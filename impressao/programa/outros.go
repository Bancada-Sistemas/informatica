//go:build !windows

package main

import "os"

// fora do Windows só é usado nos testes
func iniciar() bool {
	if o := os.Getenv("BANCADA_ORIGEM_TESTE"); o != "" {
		origens[o] = true
	}
	redeTeste = os.Getenv("BANCADA_REDE_TESTE")
	return false
}

func arqChave() string { return os.Getenv("BANCADA_CHAVE_TESTE") }

func listaWindows() ([]impWin, error) {
	return []impWin{{Nome: "OIA-8387 POS-58", Porta: "USB001", Drv: "POS-58", Pad: true}, {Nome: "Epson L355", Porta: "USB002", Drv: "Epson"}, {Nome: "Desligada", Porta: "USB003", Fora: true}}, nil
}
func imprimeWindows(nome string, b []byte) error {
	return os.WriteFile(os.Getenv("BANCADA_WIN_TESTE"), append([]byte(nome+"\n"), b...), 0o600)
}
