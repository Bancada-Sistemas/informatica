package main

// Imprimir de fora da loja: o programa pergunta à ponte do Bancada, na internet, se há pedido para este computador.
// O documento vem embaralhado com a chave deste computador (AES-GCM): a ponte guarda, mas não consegue ler nem inventar pedido.
// Cada pedido é anotado antes de imprimir, para nunca sair em dobro, e só vale por 30 minutos.

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sync"
	"time"
)

type cfgPonte struct {
	URL     string `json:"url"`
	Empresa string `json:"empresa"`
	Tok     string `json:"tok"`
}

const validade = 30 * time.Minute

var (
	poMu        sync.Mutex
	poCfg       cfgPonte
	poUltima    int64 // última conversa que deu certo com a ponte
	poErro      string
	poAcorda    = make(chan struct{}, 1)
	naPonte     sync.Mutex // imprimindo um pedido da internet: a atualização espera
	poIntervalo = 15 * time.Second
	poSoHTTPS   = true
	idPedido    = regexp.MustCompile(`^[0-9a-f]{32}$`)
	empOK       = regexp.MustCompile(`^[A-Z0-9]{2,40}$`)
	arqPonte    = func() string { return filepath.Join(pasta(), "ponte.json") }
	arqFeitos   = func() string { return filepath.Join(pasta(), "feitos.json") }
)

func lePonte() {
	if b, e := os.ReadFile(arqPonte()); e == nil {
		poMu.Lock()
		json.Unmarshal(b, &poCfg)
		poMu.Unlock()
	}
}

func ponteAgora() cfgPonte {
	poMu.Lock()
	defer poMu.Unlock()
	return poCfg
}

func estadoPonte() map[string]any {
	poMu.Lock()
	defer poMu.Unlock()
	return map[string]any{"ligada": poCfg.Tok != "", "url": poCfg.URL, "empresa": poCfg.Empresa, "ultima": poUltima, "erro": poErro}
}

// o Bancada, aberto neste computador, diz qual é a ponte da empresa (ou desliga, com o corpo vazio)
func pedePonte(w http.ResponseWriter, r *http.Request) {
	var c cfgPonte
	json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&c)
	if c.Tok != "" {
		u, e := url.Parse(c.URL)
		if e != nil || u.Host == "" || (poSoHTTPS && u.Scheme != "https") || !empOK.MatchString(c.Empresa) || len(c.Tok) > 200 {
			erro(w, 400, "endereço da ponte não aceito")
			return
		}
		c.URL = u.Scheme + "://" + u.Host
	} else {
		c = cfgPonte{}
	}
	b, _ := json.Marshal(c)
	if os.WriteFile(arqPonte(), b, 0o600) != nil {
		erro(w, 500, "não consegui guardar")
		return
	}
	poMu.Lock()
	poCfg, poUltima, poErro = c, 0, ""
	poMu.Unlock()
	select {
	case poAcorda <- struct{}{}:
	default:
	}
	responde(w, 200, map[string]any{"ok": true})
}

var clientePonte = &http.Client{Timeout: 60 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

func falaPonte(c cfgPonte, metodo, rota, extra string, corpo []byte, lim int64) ([]byte, int, error) {
	q, e := http.NewRequest(metodo, c.URL+"/imp/"+rota+"?empresa="+url.QueryEscape(c.Empresa)+"&pc="+ident()+extra, bytes.NewReader(corpo))
	if e != nil {
		return nil, 0, e
	}
	q.Header.Set("X-Bancada-Pc", c.Tok)
	q.Header.Set("User-Agent", "BancadaImpressao/"+versao)
	r, e := clientePonte.Do(q)
	if e != nil {
		return nil, 0, errors.New("sem internet")
	}
	defer r.Body.Close()
	b, e := io.ReadAll(io.LimitReader(r.Body, lim))
	return b, r.StatusCode, e
}

// pedidos já tratados, guardados em disco: reiniciar o computador não repete impressão
var feitos = map[string]int64{}

func leFeitos() {
	if b, e := os.ReadFile(arqFeitos()); e == nil {
		json.Unmarshal(b, &feitos)
	}
	if feitos == nil {
		feitos = map[string]int64{}
	}
}
func anotaFeito(id string) error {
	for k, t := range feitos {
		if time.Since(time.UnixMilli(t)) > 3*time.Hour {
			delete(feitos, k)
		}
	}
	feitos[id] = time.Now().UnixMilli()
	b, _ := json.Marshal(feitos)
	return os.WriteFile(arqFeitos(), b, 0o600)
}

type pedido struct {
	IP    string `json:"ip"`
	Porta int    `json:"porta"`
	T     int64  `json:"t"`
	Gz    bool   `json:"gz"`
}

// formato: 12 bytes de número único + AES-GCM( cabeçalho JSON + "\n" + dados da impressora )
func abrePedido(id string, b []byte) (p pedido, dados []byte, e error) {
	m := hmac.New(sha256.New, chave)
	m.Write([]byte("bancada-ponte-doc"))
	bl, e := aes.NewCipher(m.Sum(nil))
	if e != nil {
		return
	}
	g, e := cipher.NewGCM(bl)
	if e != nil || len(b) < 12 {
		return p, nil, errors.New("pedido incompleto")
	}
	t, e := g.Open(nil, b[:12], b[12:], []byte(ident()+"|"+id))
	if e != nil {
		return p, nil, errors.New("o pedido não é deste computador. Abra o Bancada nele uma vez e mande de novo")
	}
	c, d, sim := bytes.Cut(t, []byte("\n"))
	if !sim || json.Unmarshal(c, &p) != nil {
		return p, nil, errors.New("pedido incompleto")
	}
	if p.Gz {
		z, e := gzip.NewReader(bytes.NewReader(d))
		if e != nil {
			return p, nil, errors.New("pedido incompleto")
		}
		if d, e = io.ReadAll(io.LimitReader(z, maxBytes+1)); e != nil || len(d) > maxBytes {
			return p, nil, errors.New("pedido incompleto ou grande demais")
		}
	}
	return p, d, nil
}

func fazPedido(c cfgPonte, id string, b []byte) {
	naPonte.Lock()
	defer naPonte.Unlock()
	p, d, e := abrePedido(id, b)
	if e == nil {
		if a := time.Since(time.UnixMilli(p.T)); a > validade || a < -validade {
			e = errors.New("o pedido passou de 30 minutos e não foi impresso. Mande de novo")
		}
	}
	if anotaFeito(id) != nil && e == nil { // sem anotar, poderia sair em dobro
		e = errors.New("o computador da loja está sem espaço para guardar o pedido")
	}
	if e == nil {
		_, e = mandaImprimir(context.Background(), p.IP, fmt.Sprint(p.Porta), d)
	}
	m := map[string]any{"ok": e == nil}
	if e != nil {
		m["erro"] = e.Error()
	}
	r, _ := json.Marshal(m)
	for range 5 { // só o aviso é repetido, nunca a impressão
		if _, st, e := falaPonte(c, "POST", "feito", "&id="+id, r, 4096); e == nil && st < 500 {
			return
		}
		time.Sleep(3 * time.Second)
	}
}

func buscaPonte() {
	leFeitos()
	lePonte()
	sinal, cheia := "", time.Now()
	falta := map[string]time.Time{}
	var de cfgPonte
	espera := poIntervalo
	for {
		c := ponteAgora()
		if c != de {
			de, sinal, falta = c, "", map[string]time.Time{}
		}
		if c.Tok != "" && !trocando.Load() {
			if time.Since(cheia) > 30*time.Minute { // de tempos em tempos olha a lista inteira
				sinal, cheia = "", time.Now()
			}
			b, st, e := falaPonte(c, "GET", "ver", "&s="+url.QueryEscape(sinal), nil, 1<<16)
			var v struct {
				S    string   `json:"s"`
				Ids  []string `json:"ids"`
				Code string   `json:"code"`
			}
			if e == nil && json.Unmarshal(b, &v) != nil {
				e = errors.New("a ponte respondeu algo inesperado")
			}
			if e == nil && st != 200 {
				e = errors.New("a ponte recusou (" + fmt.Sprint(st) + ")")
				if v.Code == "pc" {
					e = errors.New("este computador precisa ser reconhecido de novo: abra o Bancada nele")
				}
			}
			poMu.Lock()
			if e == nil {
				poUltima, poErro = time.Now().UnixMilli(), ""
			} else {
				poErro = e.Error()
			}
			poMu.Unlock()
			if e == nil {
				espera = poIntervalo
				sinal = v.S
				for _, id := range v.Ids {
					if _, ja := feitos[id]; !ja && idPedido.MatchString(id) {
						if _, tem := falta[id]; !tem {
							falta[id] = time.Now()
						}
					}
				}
				for id, t := range falta {
					d, st, e := falaPonte(c, "GET", "doc", "&id="+id, nil, 9<<20)
					if e == nil && st == 200 {
						delete(falta, id)
						fazPedido(c, id, d)
					} else if time.Since(t) > 3*time.Minute { // cancelado ou já apagado
						delete(falta, id)
					}
				}
			} else {
				espera = min(espera*2, 2*time.Minute)
			}
		}
		select {
		case <-poAcorda:
			espera = poIntervalo
		case <-time.After(espera):
		}
	}
}
