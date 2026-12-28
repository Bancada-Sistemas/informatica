package main

// O ícone segue a cor do aplicativo da empresa. O Bancada manda os desenhos prontos; o programa guarda,
// usa na lista de aplicativos do Windows e põe no arquivo novo a cada atualização (só os bytes dos ícones mudam).

import (
	"bytes"
	"encoding/binary"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
)

// posição de cada ícone dentro do .exe (programa.json)
type vaga struct {
	N   int `json:"n"`
	Pos int `json:"pos"`
	Tam int `json:"tam"`
}

const tamPNG = 20000

var (
	icoTam = []int{16, 20, 24, 32, 40, 48, 64, 256}
	corHex = regexp.MustCompile(`^[0-9a-f]{6}$`)
	arqBin = func() string { return filepath.Join(pasta(), "icone.bin") }
	arqIco = func() string { return filepath.Join(pasta(), "icone.ico") }
)

func bytesIco(n int) int {
	if n == 256 {
		return tamPNG
	}
	return 40 + n*n*4 + (n+31)/32*4*n
}

// separa e confere: medidas certas e formato de ícone
func parteIcones(b []byte) [][]byte {
	var L [][]byte
	for _, n := range icoTam {
		t := bytesIco(n)
		if len(b) < t {
			return nil
		}
		p := b[:t]
		b = b[t:]
		if n == 256 {
			if !bytes.HasPrefix(p, []byte("\x89PNG\r\n\x1a\n")) {
				return nil
			}
		} else if binary.LittleEndian.Uint32(p) != 40 || int(binary.LittleEndian.Uint32(p[4:])) != n || binary.LittleEndian.Uint16(p[14:]) != 32 {
			return nil
		}
		L = append(L, p)
	}
	if len(b) != 0 {
		return nil
	}
	return L
}

func pintaIcones(exe []byte, vagas []vaga) {
	b, e := os.ReadFile(arqBin())
	if e != nil {
		return
	}
	L := parteIcones(b)
	if L == nil || len(vagas) != len(L) {
		return
	}
	for i, v := range vagas {
		if v.N != icoTam[i] || v.Tam != len(L[i]) || v.Pos < 0 || v.Pos+v.Tam > len(exe) {
			return
		}
	}
	for i, v := range vagas {
		copy(exe[v.Pos:], L[i])
	}
}

func pedeIcone(w http.ResponseWriter, r *http.Request) {
	cor := r.URL.Query().Get("c")
	b, e := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
	L := parteIcones(b)
	if e != nil || L == nil || !corHex.MatchString(cor) {
		erro(w, 400, "ícone não aceito")
		return
	}
	var o bytes.Buffer
	binary.Write(&o, binary.LittleEndian, []uint16{0, 1, uint16(len(L))})
	pos := 6 + 16*len(L)
	for i, p := range L {
		n := byte(icoTam[i]) // 256 vira 0, como o formato pede
		o.Write([]byte{n, n, 0, 0, 1, 0, 32, 0})
		binary.Write(&o, binary.LittleEndian, []uint32{uint32(len(p)), uint32(pos)})
		pos += len(p)
	}
	for _, p := range L {
		o.Write(p)
	}
	if os.WriteFile(arqBin(), b, 0o600) != nil || os.WriteFile(arqIco(), o.Bytes(), 0o600) != nil {
		erro(w, 500, "não consegui guardar o ícone")
		return
	}
	mudaSit(func(s *situacao) { s.Cor = cor })
	registraApp(arqProg())
	responde(w, 200, map[string]any{"ok": true})
}
