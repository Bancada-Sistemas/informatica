//go:build !windows

package main

import (
	"os"
	"os/exec"
	"syscall"
	"time"
)

// fora do Windows só é usado nos testes
func iniciar() bool {
	if len(os.Args) > 1 && os.Args[1] == "/remover" {
		os.Remove(arqProg())
		syscall.Kill(os.Getppid(), syscall.SIGKILL)
		return true
	}
	if o := os.Getenv("BANCADA_ORIGEM_TESTE"); o != "" {
		origens[o] = true
	}
	redeTeste = os.Getenv("BANCADA_REDE_TESTE")
	if os.Getenv("BANCADA_PONTE_TESTE") != "" {
		poSoHTTPS, poIntervalo = false, time.Second
	}
	if u := os.Getenv("BANCADA_ATUALIZA_TESTE"); u != "" {
		enderecoBase = u
	}
	return false
}

func pasta() string                   { return os.Getenv("BANCADA_PASTA_TESTE") }
func semJanela(c *exec.Cmd) *exec.Cmd { return c }

func registraApp(string) {}

func arqChave() string { return os.Getenv("BANCADA_CHAVE_TESTE") }

func listaWindows() ([]impWin, error) {
	return []impWin{{Nome: "OIA-8387 POS-58", Porta: "USB001", Drv: "POS-58", Pad: true}, {Nome: "Epson L355", Porta: "USB002", Drv: "Epson"}, {Nome: "Desligada", Porta: "USB003", Fora: true}}, nil
}
func imprimeWindows(nome string, b []byte) error {
	return os.WriteFile(os.Getenv("BANCADA_WIN_TESTE"), append([]byte(nome+"\n"), b...), 0o600)
}
