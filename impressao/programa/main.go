// Bancada Impressão — programa do computador da loja.
// O navegador não consegue falar com o IP de uma impressora; este programa faz só essa ponte.
//   - atende apenas páginas do endereço do Bancada, neste computador e na rede interna da loja;
//   - o celular só imprime com a assinatura da chave deste programa, que o Bancada entrega a quem
//     está cadastrado na empresa. A chave nunca passa pela rede: vai só a assinatura de cada pedido;
//   - só envia para endereços da rede interna, nas portas de impressora;
//   - não guarda nem envia para a internet nada do que imprime;
//   - da internet, baixa a atualização dele mesmo e busca, na ponte do Bancada, os pedidos feitos fora da loja
//     (ponte.go): vêm embaralhados com a chave deste computador.
package main

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
)

const (
	porta    = "9180"
	folga    = 10 * time.Minute // diferença aceita entre o relógio do celular e o do computador
	maxBytes = 30 << 20
)

var versao = "1.5"

var origens = map[string]bool{"https://bancada-sistemas.github.io": true}

// só nos testes fora do Windows (outros.go): uma faixa simulada
var redeTeste string

func portaOK(p int) bool { return (p >= 9100 && p <= 9109) || p == 6101 }

// só rede interna, nunca este próprio computador nem a internet
func ipOK(s string) (net.IP, error) {
	ip := net.ParseIP(strings.TrimSpace(s)).To4()
	if ip == nil {
		return nil, errors.New("o número do IP não está certo")
	}
	if redeTeste != "" && strings.HasPrefix(ip.String(), redeTeste) {
		return ip, nil
	}
	if !ip.IsPrivate() && !ip.IsLinkLocalUnicast() {
		return nil, errors.New("este IP não é da rede interna da loja")
	}
	return ip, nil
}

func responde(w http.ResponseWriter, cod int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(cod)
	json.NewEncoder(w).Encode(v)
}
func erro(w http.ResponseWriter, cod int, m string) {
	responde(w, cod, map[string]any{"ok": false, "erro": m})
}

// o pedido veio deste próprio computador?
func daqui(r *http.Request) bool {
	h, _, e := net.SplitHostPort(r.RemoteAddr)
	ip := net.ParseIP(h)
	return e == nil && ip != nil && ip.IsLoopback() && (r.Host == "127.0.0.1:"+porta || r.Host == "localhost:"+porta)
}

// neste computador, 127.0.0.1; na rede da loja, sempre pelo número do IP (um nome de site apontado para cá é recusado)
func hostOK(r *http.Request) bool {
	if daqui(r) {
		return true
	}
	h, p, e := net.SplitHostPort(r.Host)
	if e != nil || p != porta {
		return false
	}
	_, e = ipOK(h)
	return e == nil
}

// só para pedidos feitos neste computador
func local(f http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !daqui(r) {
			erro(w, 403, "só no computador da loja")
			return
		}
		f(w, r)
	}
}

var (
	chave  []byte
	usados = map[string]time.Time{}
	usMu   sync.Mutex
)

// a chave é criada na primeira vez e fica na pasta do programa
func carregaChave(arq string) error {
	if b, e := os.ReadFile(arq); e == nil {
		if k, e := hex.DecodeString(strings.TrimSpace(string(b))); e == nil && len(k) == 32 {
			chave = k
			return nil
		}
	}
	k := make([]byte, 32)
	if _, e := rand.Read(k); e != nil {
		return e
	}
	chave = k
	return os.WriteFile(arq, []byte(hex.EncodeToString(k)), 0o600)
}

// identificação pública: serve para o celular reconhecer este computador, não para imprimir
func ident() string {
	h := sha256.Sum256(append([]byte("bancada-id:"), chave...))
	return hex.EncodeToString(h[:8])
}

func assina(texto string) string {
	m := hmac.New(sha256.New, chave)
	m.Write([]byte(texto))
	return hex.EncodeToString(m.Sum(nil))
}

// confere a assinatura: chave certa, documento sem alteração, pedido recente e nunca usado antes
func assinado(r *http.Request, corpo []byte) error {
	q := r.URL.Query()
	t, e := strconv.ParseInt(q.Get("t"), 10, 64)
	n := q.Get("n")
	if e != nil || len(n) < 12 || len(n) > 64 {
		return errors.New("este aparelho não está autorizado. Abra o Bancada no computador da loja uma vez e tente de novo")
	}
	h := sha256.Sum256(corpo)
	quer := assina(strings.Join([]string{r.URL.Path, q.Get("ip"), q.Get("porta"), q.Get("t"), n, hex.EncodeToString(h[:])}, "\n"))
	if !hmac.Equal([]byte(quer), []byte(q.Get("a"))) {
		return errors.New("este aparelho não está autorizado. Abra o Bancada no computador da loja uma vez e tente de novo")
	}
	d := time.Since(time.UnixMilli(t))
	if d > folga || d < -folga {
		return errors.New("a hora do celular e a do computador estão diferentes. Acerte as duas e tente de novo")
	}
	usMu.Lock()
	defer usMu.Unlock()
	for k, v := range usados {
		if time.Since(v) > 3*folga {
			delete(usados, k)
		}
	}
	if _, ja := usados[n]; ja {
		return errors.New("este pedido já foi impresso")
	}
	usados[n] = time.Now()
	return nil
}

// confere quem está pedindo antes de qualquer coisa
func guarda(f http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !hostOK(r) {
			erro(w, 403, "endereço não aceito")
			return
		}
		o := r.Header.Get("Origin")
		if !origens[o] {
			erro(w, 403, "página não autorizada")
			return
		}
		h := w.Header()
		h.Set("Access-Control-Allow-Origin", o)
		h.Set("Vary", "Origin")
		h.Set("Cache-Control", "no-store")
		if r.Method == http.MethodOptions {
			h.Set("Access-Control-Allow-Methods", "GET, POST")
			h.Set("Access-Control-Allow-Headers", "Content-Type")
			h.Set("Access-Control-Allow-Private-Network", "true")
			w.WriteHeader(204)
			return
		}
		f(w, r)
	}
}

func redes() []net.IP {
	var L []net.IP
	is, _ := net.Interfaces()
	for _, i := range is {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		as, _ := i.Addrs()
		for _, a := range as {
			if n, ok := a.(*net.IPNet); ok {
				if ip := n.IP.To4(); ip != nil && ip.IsPrivate() {
					L = append(L, ip)
				}
			}
		}
	}
	return L
}

func estado(w http.ResponseWriter, r *http.Request) {
	ips := []string{}
	for _, ip := range redes() {
		ips = append(ips, ip.String())
	}
	pc, _ := os.Hostname()
	responde(w, 200, map[string]any{"ok": true, "programa": "Bancada Impressão", "versao": versao, "pc": pc, "ips": ips, "id": ident(), "chave": hex.EncodeToString(chave), "atualiza": leSit(), "auto": !leSit().Manual, "fase": faseAgora(), "cor": leSit().Cor, "ponte": estadoPonte()})
}

// o celular pergunta se é este o computador certo
func ola(w http.ResponseWriter, r *http.Request) {
	responde(w, 200, map[string]any{"ok": true, "id": ident(), "versao": versao})
}

type achada struct {
	IP    string `json:"ip"`
	Porta int    `json:"porta"`
	Nome  string `json:"nome"`
}

var titulo = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)

// muitas impressoras de rede têm uma página de configuração; o título dela ajuda a reconhecer o modelo
func nomeDe(ip string) string {
	c := http.Client{Timeout: 1200 * time.Millisecond}
	r, e := c.Get("http://" + ip + "/")
	if e != nil {
		return ""
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(r.Body, 65536))
	m := titulo.FindSubmatch(b)
	if m == nil {
		return ""
	}
	t := strings.Join(strings.Fields(html.UnescapeString(strings.ToValidUTF8(string(m[1]), ""))), " ")
	if R := []rune(t); len(R) > 60 {
		t = string(R[:60])
	}
	return t
}

func abre(ip string, p int, t time.Duration) bool {
	c, e := net.DialTimeout("tcp4", net.JoinHostPort(ip, strconv.Itoa(p)), t)
	if e != nil {
		return false
	}
	c.Close()
	return true
}

var procurando sync.Mutex

func procurar(w http.ResponseWriter, r *http.Request) {
	procurando.Lock()
	defer procurando.Unlock()
	porta := 9100
	if p, e := strconv.Atoi(r.URL.Query().Get("porta")); e == nil && portaOK(p) {
		porta = p
	}
	base := map[string]bool{}
	faixas := []string{}
	add := func(ip net.IP) {
		b := fmt.Sprintf("%d.%d.%d.", ip[0], ip[1], ip[2])
		if !base[b] {
			base[b] = true
			faixas = append(faixas, b)
		}
	}
	if redeTeste != "" {
		add(net.ParseIP(redeTeste + "1").To4())
	}
	for _, ip := range redes() {
		add(ip.To4())
	}
	if x := r.URL.Query().Get("rede"); x != "" { // outra faixa da loja, digitada na tela
		ip, e := ipOK(x)
		if e != nil {
			erro(w, 400, e.Error())
			return
		}
		add(ip)
	}
	var mu sync.Mutex
	L := map[string]*achada{}
	passada := func(t time.Duration) {
		var wg sync.WaitGroup
		vaga := make(chan struct{}, 128)
		for _, b := range faixas {
			for n := 1; n < 255; n++ {
				ip := b + strconv.Itoa(n)
				if L[ip] != nil {
					continue
				}
				wg.Add(1)
				go func() {
					defer wg.Done()
					vaga <- struct{}{}
					defer func() { <-vaga }()
					if r.Context().Err() == nil && abre(ip, porta, t) {
						mu.Lock()
						L[ip] = &achada{IP: ip, Porta: porta}
						mu.Unlock()
					}
				}()
			}
		}
		wg.Wait()
	}
	passada(500 * time.Millisecond)
	passada(1500 * time.Millisecond) // impressora no Wi-Fi pode demorar para acordar
	var wg sync.WaitGroup
	for _, a := range L {
		wg.Add(1)
		go func() { defer wg.Done(); a.Nome = nomeDe(a.IP) }()
	}
	wg.Wait()
	S := []*achada{}
	for _, a := range L {
		S = append(S, a)
	}
	sort.Slice(S, func(i, j int) bool { return string(net.ParseIP(S[i].IP).To4()) < string(net.ParseIP(S[j].IP).To4()) })
	responde(w, 200, map[string]any{"ok": true, "impressoras": S, "faixas": faixas})
}

func alvo(r *http.Request) (string, int, error) {
	return alvoDe(r.URL.Query().Get("ip"), r.URL.Query().Get("porta"))
}
func alvoDe(ipq, pq string) (string, int, error) {
	ip, e := ipOK(ipq)
	if e != nil {
		return "", 0, e
	}
	p := 9100
	if s := pq; s != "" && s != "0" {
		p, e = strconv.Atoi(s)
		if e != nil || !portaOK(p) {
			return "", 0, errors.New("porta de impressora não aceita (use 9100)")
		}
	}
	return ip.String(), p, nil
}

func explica(e error) string {
	var ne net.Error
	switch {
	case errors.Is(e, syscall.ECONNREFUSED), strings.Contains(e.Error(), "refused"):
		return "este IP respondeu, mas não aceitou a impressão. Confira se é o IP da impressora e se ela não está ocupada"
	case errors.As(e, &ne) && ne.Timeout():
		return "a impressora não respondeu neste IP. Confira se está ligada, na mesma rede e se o IP não mudou"
	default:
		return "não consegui chegar neste IP. Confira o cabo ou o Wi-Fi da impressora"
	}
}

// impressora instalada no Windows (cabo USB ou rede), pelo nome dela
type impWin struct {
	Nome  string `json:"nome"`
	Porta string `json:"porta"`
	Drv   string `json:"driver"`
	Fora  bool   `json:"fora"` // o Windows diz que está desligada
	Pad   bool   `json:"padrao"`
}

func windowsLista(w http.ResponseWriter, r *http.Request) {
	L, e := listaWindows()
	if e != nil {
		erro(w, 500, "não consegui ler as impressoras do Windows: "+e.Error())
		return
	}
	responde(w, 200, map[string]any{"ok": true, "impressoras": L})
}

func achaWindows(nome string) (*impWin, error) {
	L, e := listaWindows()
	if e != nil {
		return nil, errors.New("não consegui ler as impressoras do Windows")
	}
	for i := range L {
		if strings.EqualFold(L[i].Nome, nome) {
			if L[i].Fora {
				return nil, errors.New("o Windows diz que a impressora está desligada ou desconectada. Confira o cabo e se ela está ligada")
			}
			return &L[i], nil
		}
	}
	return nil, errors.New("esta impressora não está mais instalada no Windows")
}

func testar(w http.ResponseWriter, r *http.Request) {
	if nome, sim := strings.CutPrefix(r.URL.Query().Get("ip"), "win:"); sim {
		if _, e := achaWindows(nome); e != nil {
			erro(w, 502, e.Error())
			return
		}
		responde(w, 200, map[string]any{"ok": true, "nome": nome})
		return
	}
	ip, p, e := alvo(r)
	if e != nil {
		erro(w, 400, e.Error())
		return
	}
	c, e := net.DialTimeout("tcp4", net.JoinHostPort(ip, strconv.Itoa(p)), 4*time.Second)
	if e != nil {
		erro(w, 502, explica(e))
		return
	}
	c.Close()
	responde(w, 200, map[string]any{"ok": true, "nome": nomeDe(ip)})
}

// uma impressão por vez em cada impressora
var filas sync.Map

func imprimir(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		erro(w, 405, "use POST")
		return
	}
	b, e := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBytes))
	if e != nil {
		erro(w, 413, "o documento chegou incompleto ou é grande demais; nada foi impresso")
		return
	}
	if !daqui(r) {
		if e := assinado(r, b); e != nil {
			erro(w, 403, e.Error())
			return
		}
	}
	cod, e := mandaImprimir(r.Context(), r.URL.Query().Get("ip"), r.URL.Query().Get("porta"), b)
	if e != nil {
		erro(w, cod, e.Error())
		return
	}
	responde(w, 200, map[string]any{"ok": true, "bytes": len(b)})
}

// manda para a impressora: a mesma regra para este computador, para os celulares da loja e para os pedidos da internet
func mandaImprimir(ctx context.Context, ipq, pq string, b []byte) (int, error) {
	win, ehWin := strings.CutPrefix(ipq, "win:")
	var ip string
	var p int
	var e error
	if ehWin {
		ip = "win:" + strings.ToLower(win)
	} else if ip, p, e = alvoDe(ipq, pq); e != nil {
		return 400, e
	}
	if len(b) == 0 {
		return 400, errors.New("nada para imprimir")
	}
	m, _ := filas.LoadOrStore(ip, &sync.Mutex{})
	m.(*sync.Mutex).Lock()
	defer m.(*sync.Mutex).Unlock()
	if ctx.Err() != nil {
		return 499, errors.New("quem pediu desistiu enquanto esperava a vez")
	}
	if ehWin {
		x, e := achaWindows(win)
		if e == nil {
			e = imprimeWindows(x.Nome, b)
		}
		return 502, e
	}
	c, e := net.DialTimeout("tcp4", net.JoinHostPort(ip, strconv.Itoa(p)), 6*time.Second)
	if e != nil {
		return 502, errors.New(explica(e))
	}
	defer c.Close()
	n := 0
	for n < len(b) {
		f := min(n+4096, len(b))
		c.SetWriteDeadline(time.Now().Add(40 * time.Second)) // a impressora segura os dados enquanto imprime
		k, e := c.Write(b[n:f])
		n += k
		if e != nil {
			return 502, errors.New("a impressora parou de receber no meio da impressão. Confira o papel e a tampa antes de mandar de novo")
		}
	}
	// encerra o envio e espera a impressora fechar, para o final do documento não se perder
	if t, ok := c.(*net.TCPConn); ok {
		t.CloseWrite()
	}
	c.SetReadDeadline(time.Now().Add(1500 * time.Millisecond))
	io.Copy(io.Discard, c)
	return 200, nil
}

func servidor() *http.Server {
	mx := http.NewServeMux()
	mx.HandleFunc("/estado", guarda(local(estado)))
	mx.HandleFunc("/procurar", guarda(local(procurar)))
	mx.HandleFunc("/windows", guarda(local(windowsLista)))
	mx.HandleFunc("/testar", guarda(local(testar)))
	mx.HandleFunc("/atualizar", guarda(local(soPost(pedeAtualizar))))
	mx.HandleFunc("/auto", guarda(local(soPost(pedeAuto))))
	mx.HandleFunc("/ponte", guarda(local(soPost(pedePonte))))
	mx.HandleFunc("/icone", guarda(local(soPost(pedeIcone))))
	mx.HandleFunc("/remover", guarda(local(soPost(pedeRemover))))
	mx.HandleFunc("/ola", guarda(ola))
	mx.HandleFunc("/imprimir", guarda(imprimir))
	mx.HandleFunc("/{$}", func(w http.ResponseWriter, r *http.Request) {
		if !hostOK(r) {
			erro(w, 403, "endereço não aceito")
			return
		}
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		fmt.Fprintf(w, "Bancada Impressão %s está funcionando neste computador.\nVolte ao Bancada: Configurações > Aparelhos.\n", versao)
	})
	return &http.Server{Handler: mx, ReadHeaderTimeout: 10 * time.Second, ReadTimeout: 2 * time.Minute, IdleTimeout: 2 * time.Minute, MaxHeaderBytes: 32 << 10,
		ErrorLog: log.New(io.Discard, "", 0)}
}

func rodar() error {
	for {
		e := escuta()
		if !trocando.Load() {
			return e
		}
		<-retoma // a atualização não entrou: volta a atender com esta versão
	}
}

func escuta() error {
	var l net.Listener
	var e error
	for range 20 { // a versão anterior pode estar fechando
		if l, e = net.Listen("tcp4", ":"+porta); e == nil {
			break
		}
		time.Sleep(300 * time.Millisecond)
	}
	if e != nil {
		return e
	}
	s := servidor()
	srvAgora.Store(s)
	return s.Serve(l)
}

func main() {
	// a versão que está instalada confere se o arquivo novo abre neste computador antes de trocar
	if len(os.Args) > 2 && os.Args[1] == "/conferir" {
		if os.Args[2] != versao {
			os.Exit(3)
		}
		return
	}
	if iniciar() {
		return
	}
	if carregaChave(arqChave()) != nil && chave == nil {
		return
	}
	if x := leSit(); x.Para != "" && !maior(x.Para, versao) { // a versão que tinha dado erro já é esta
		mudaSit(func(s *situacao) { s.Erro, s.ErroEm, s.Para, s.Vezes = "", 0, "", 0 })
	}
	go sozinho()
	go buscaPonte()
	rodar()
}
