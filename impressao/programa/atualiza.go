package main

// Atualização automática: baixa só do endereço oficial do Bancada, confere o arquivo, espera as impressões
// terminarem, troca e confirma que o novo está funcionando. Se algo falhar, a versão anterior volta sozinha.

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

var enderecoBase = "https://bancada-sistemas.github.io/informatica/impressao/"

const maxPrograma = 60 << 20

type situacao struct {
	Manual bool   `json:"manual"` // true = não atualizar sozinho
	Fase   string `json:"-"`
	Erro   string `json:"erro,omitempty"`
	ErroEm int64  `json:"erroEm,omitempty"`
	Para   string `json:"para,omitempty"` // versão que não entrou
	Vezes  int    `json:"vezes,omitempty"`
	De     string `json:"de,omitempty"`
	Em     int64  `json:"em,omitempty"`  // quando atualizou
	Cor    string `json:"cor,omitempty"` // cor do aplicativo usada no ícone
}

var (
	sitMu     sync.Mutex
	fase      atomic.Value
	atuando   sync.Mutex
	trocando  atomic.Bool
	retoma    = make(chan struct{})
	srvAgora  atomic.Pointer[http.Server]
	arqSit    = func() string { return filepath.Join(pasta(), "situacao.json") }
	arqNovo   = func() string { return filepath.Join(pasta(), "BancadaImpressao-novo.exe") }
	arqAntigo = func() string { return filepath.Join(pasta(), "BancadaImpressao-anterior.exe") }
	arqProg   = func() string { return filepath.Join(pasta(), "BancadaImpressao.exe") }
)

func leSit() (s situacao) {
	sitMu.Lock()
	defer sitMu.Unlock()
	if b, e := os.ReadFile(arqSit()); e == nil {
		json.Unmarshal(b, &s)
	}
	return
}
func mudaSit(f func(*situacao)) {
	s := leSit()
	f(&s)
	sitMu.Lock()
	defer sitMu.Unlock()
	if b, e := json.Marshal(s); e == nil {
		os.WriteFile(arqSit(), b, 0o600)
	}
}
func diz(f string) { fase.Store(f) }
func faseAgora() string {
	s, _ := fase.Load().(string)
	return s
}

// 1.10 é maior que 1.9
func maior(a, b string) bool {
	x, y := strings.Split(a, "."), strings.Split(b, ".")
	for i := range max(len(x), len(y)) {
		m, n := 0, 0
		if i < len(x) {
			m, _ = strconv.Atoi(x[i])
		}
		if i < len(y) {
			n, _ = strconv.Atoi(y[i])
		}
		if m != n {
			return m > n
		}
	}
	return false
}

func pega(arq string, lim int64, t time.Duration) ([]byte, error) {
	b, _ := url.Parse(enderecoBase)
	c := http.Client{Timeout: t, CheckRedirect: func(r *http.Request, v []*http.Request) error {
		if r.URL.Host != b.Host || r.URL.Scheme != b.Scheme || len(v) > 3 {
			return errors.New("endereço diferente do oficial")
		}
		return nil
	}}
	r, e := c.Get(enderecoBase + arq + "?t=" + strconv.FormatInt(time.Now().UnixMilli(), 10))
	if e != nil {
		return nil, errors.New("não consegui baixar. Confira a internet do computador")
	}
	defer r.Body.Close()
	if r.StatusCode != 200 {
		return nil, errors.New("o arquivo não está disponível agora (código " + strconv.Itoa(r.StatusCode) + ")")
	}
	d, e := io.ReadAll(io.LimitReader(r.Body, lim+1))
	if e != nil {
		return nil, errors.New("a internet caiu no meio do download")
	}
	if int64(len(d)) > lim {
		return nil, errors.New("o arquivo baixado não é o esperado")
	}
	return d, nil
}

type publicada struct {
	Versao string `json:"versao"`
	Sha256 string `json:"sha256"`
	Bytes  int    `json:"bytes"`
	Icones []vaga `json:"icones"`
}

// o programa responde nesta versão?
func respondeVersao(v string, t time.Duration) bool {
	for fim := time.Now().Add(t); time.Now().Before(fim); time.Sleep(300 * time.Millisecond) {
		q, _ := http.NewRequest("GET", "http://127.0.0.1:"+porta+"/ola", nil)
		for o := range origens {
			q.Header.Set("Origin", o)
			break
		}
		c := http.Client{Timeout: 2 * time.Second, Transport: &http.Transport{DisableKeepAlives: true}}
		r, e := c.Do(q)
		if e != nil {
			continue
		}
		var x struct {
			Versao string `json:"versao"`
		}
		json.NewDecoder(r.Body).Decode(&x)
		r.Body.Close()
		if x.Versao == v {
			return true
		}
	}
	return false
}

func atualizar() {
	if !atuando.TryLock() {
		return
	}
	defer atuando.Unlock()
	defer diz("")
	diz("procurando")
	b, e := pega("programa.json", 4096, 30*time.Second)
	var p publicada
	if e == nil && (json.Unmarshal(b, &p) != nil || len(p.Sha256) != 64 || p.Versao == "") {
		e = errors.New("não consegui ler qual é a versão nova")
	}
	if e == nil && !maior(p.Versao, versao) {
		mudaSit(func(s *situacao) { s.Erro, s.ErroEm, s.Para, s.Vezes = "", 0, "", 0 })
		return
	}
	if e == nil {
		e = troca(p)
	}
	if e != nil {
		mudaSit(func(s *situacao) {
			if s.Para != p.Versao {
				s.Vezes = 0
			}
			s.Erro, s.ErroEm, s.Para, s.Vezes = e.Error(), time.Now().UnixMilli(), p.Versao, s.Vezes+1
		})
	}
}

func troca(p publicada) error {
	diz("baixando")
	d, e := pega("BancadaImpressao.exe", maxPrograma, 10*time.Minute)
	if e != nil {
		return e
	}
	h := sha256.Sum256(d)
	if len(d) != p.Bytes || !strings.EqualFold(hex.EncodeToString(h[:]), p.Sha256) {
		return errors.New("o arquivo baixado não confere com o oficial; não foi instalado")
	}
	diz("conferindo")
	pintaIcones(d, p.Icones)
	os.Remove(arqNovo())
	if e := os.WriteFile(arqNovo(), d, 0o755); e != nil {
		return errors.New("não consegui guardar o arquivo novo. Confira o espaço livre do computador e o antivírus")
	}
	defer os.Remove(arqNovo())
	ctx, para := context.WithTimeout(context.Background(), 30*time.Second)
	defer para()
	if semJanela(exec.CommandContext(ctx, arqNovo(), "/conferir", p.Versao)).Run() != nil {
		return errors.New("o Windows ou o antivírus não deixou abrir o programa novo")
	}
	diz("instalando")
	trocando.Store(true)
	naPonte.Lock() // espera o pedido da internet que estiver imprimindo
	volta := func() { naPonte.Unlock(); trocando.Store(false); retoma <- struct{}{} }
	// deixa terminar o que está imprimindo antes de fechar
	if s := srvAgora.Load(); s != nil {
		c2, p2 := context.WithTimeout(context.Background(), 3*time.Minute)
		e := s.Shutdown(c2)
		p2()
		if e != nil {
			volta()
			return errors.New("havia uma impressão em andamento")
		}
	}
	os.Remove(arqAntigo())
	if os.Rename(arqProg(), arqAntigo()) != nil {
		volta()
		return errors.New("o Windows não deixou trocar o programa. Pode ser o antivírus")
	}
	desfaz := func() {
		os.Remove(arqProg())
		for range 20 {
			if os.Rename(arqAntigo(), arqProg()) == nil {
				break
			}
			time.Sleep(250 * time.Millisecond)
			os.Remove(arqProg())
		}
		volta()
	}
	if os.Rename(arqNovo(), arqProg()) != nil {
		desfaz()
		return errors.New("o Windows não deixou trocar o programa. Pode ser o antivírus")
	}
	c := semJanela(exec.Command(arqProg()))
	if c.Start() != nil {
		desfaz()
		return errors.New("o programa novo não abriu. A versão anterior continua funcionando")
	}
	if !respondeVersao(p.Versao, 30*time.Second) {
		c.Process.Kill()
		c.Wait()
		desfaz()
		return errors.New("o programa novo não respondeu. A versão anterior continua funcionando")
	}
	mudaSit(func(s *situacao) {
		s.Erro, s.ErroEm, s.Para, s.Vezes, s.De, s.Em = "", 0, "", 0, versao, time.Now().UnixMilli()
	})
	os.Exit(0)
	return nil
}

func sozinho() {
	time.Sleep(time.Minute)
	os.Remove(arqAntigo())
	for {
		if !leSit().Manual {
			atualizar()
		}
		if s := leSit(); s.Erro != "" && s.Vezes < 3 {
			time.Sleep(20 * time.Minute)
		} else {
			time.Sleep(6 * time.Hour)
		}
	}
}

func soPost(f http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			erro(w, 405, "use POST")
			return
		}
		f(w, r)
	}
}
func pedeAtualizar(w http.ResponseWriter, r *http.Request) {
	go atualizar()
	responde(w, 200, map[string]any{"ok": true})
}
func pedeAuto(w http.ResponseWriter, r *http.Request) {
	mudaSit(func(s *situacao) { s.Manual = r.URL.Query().Get("v") == "0" })
	responde(w, 200, map[string]any{"ok": true, "auto": !leSit().Manual})
}
func pedeRemover(w http.ResponseWriter, r *http.Request) {
	if !atuando.TryLock() {
		erro(w, 409, "o programa está se atualizando agora. Espere terminar")
		return
	}
	atuando.Unlock()
	if semJanela(exec.Command(arqProg(), "/remover", "/sim")).Start() != nil {
		erro(w, 500, "o Windows não deixou abrir a remoção. Use Configurações, Aplicativos, Bancada Impressão, Desinstalar")
		return
	}
	responde(w, 200, map[string]any{"ok": true})
}
