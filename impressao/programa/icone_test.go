package main

import (
	"bytes"
	"encoding/json"
	"os"
	"testing"
)

func TestPinta(t *testing.T) {
	d := t.TempDir()
	os.Setenv("BANCADA_PASTA_TESTE", d)
	exe, _ := os.ReadFile("../BancadaImpressao.exe")
	b, _ := os.ReadFile("../programa.json")
	var p publicada
	json.Unmarshal(b, &p)
	n := append([]byte{}, exe...)
	pintaIcones(n, p.Icones)
	if !bytes.Equal(n, exe) {
		t.Fatal("sem cor guardada não pode mudar")
	}
	ic, _ := os.ReadFile("icone/icone.bin")
	x := append([]byte{}, ic...)
	x[45] ^= 0x55
	os.WriteFile(arqBin(), x, 0o600)
	pintaIcones(n, p.Icones)
	dif := 0
	for i := range n {
		if n[i] != exe[i] {
			dif++
		}
	}
	if dif != 1 || len(n) != len(exe) {
		t.Fatal("mudou fora do ícone", dif)
	}
	if parteIcones(ic[:len(ic)-1]) != nil || parteIcones(append(ic, 0)) != nil {
		t.Fatal("aceitou tamanho errado")
	}
}
