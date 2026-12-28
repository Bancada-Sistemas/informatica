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
