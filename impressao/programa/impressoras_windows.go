//go:build windows

package main

import (
	"errors"
	"strings"
	"unsafe"

	"golang.org/x/sys/windows"
)

// envio direto (RAW): os dados da impressora vão como estão, sem a página, as margens e o tamanho de papel do driver
var (
	spool        = windows.NewLazySystemDLL("winspool.drv")
	pEnum        = spool.NewProc("EnumPrintersW")
	pPadrao      = spool.NewProc("GetDefaultPrinterW")
	pOpen        = spool.NewProc("OpenPrinterW")
	pClose       = spool.NewProc("ClosePrinter")
	pDriver      = spool.NewProc("GetPrinterDriverW")
	pStartDoc    = spool.NewProc("StartDocPrinterW")
	pEndDoc      = spool.NewProc("EndDocPrinter")
	pStartPage   = spool.NewProc("StartPagePrinter")
	pEndPage     = spool.NewProc("EndPagePrinter")
	pWrite       = spool.NewProc("WritePrinter")
	pAbort       = spool.NewProc("AbortPrinter")
	semImpressao = []string{"PORTPROMPT:", "NUL:", "SHRFAX:", "FILE:", "XPSPORT:", "MICROSOFT.OFFICE.ONENOTE"}
)

// PRINTER_INFO_2W
type info2 struct {
	servidor, nome, compart, porta, driver, coment, local *uint16
	devmode                                               uintptr
	sep, proc, tipo, param                                *uint16
	seg                                                   uintptr
	atrib, prio, prioPad, ini, fim, estado, fila, ppm     uint32
}

// DOC_INFO_1W
type docInfo struct{ nome, saida, tipo *uint16 }

func motivo(e error) string {
	var n windows.Errno
	if errors.As(e, &n) && n == 0 {
		return "erro do Windows"
	}
	return e.Error()
}

func listaWindows() ([]impWin, error) {
	const locais, ligadas = 2, 4
	var cab, n uint32
	pEnum.Call(locais|ligadas, 0, 2, 0, 0, uintptr(unsafe.Pointer(&cab)), uintptr(unsafe.Pointer(&n)))
	L := []impWin{}
	if cab == 0 {
		return L, nil
	}
	// a lista precisa começar num endereço alinhado, por isso uint64
	buf := make([]uint64, cab/8+1)
	r, _, e := pEnum.Call(locais|ligadas, 0, 2, uintptr(unsafe.Pointer(&buf[0])), uintptr(cab), uintptr(unsafe.Pointer(&cab)), uintptr(unsafe.Pointer(&n)))
	if r == 0 {
		return nil, errors.New(motivo(e))
	}
	pad := ""
	b := make([]uint16, 512)
	tam := uint32(len(b))
	if r, _, _ := pPadrao.Call(uintptr(unsafe.Pointer(&b[0])), uintptr(unsafe.Pointer(&tam))); r != 0 {
		pad = windows.UTF16ToString(b)
	}
fora:
	for _, x := range unsafe.Slice((*info2)(unsafe.Pointer(&buf[0])), n) {
		nome, porta := windows.UTF16PtrToString(x.nome), windows.UTF16PtrToString(x.porta)
		for _, s := range semImpressao { // PDF, fax, OneNote: não são impressoras de verdade
			if strings.HasPrefix(strings.ToUpper(porta), s) {
				continue fora
			}
		}
		const usarOffline, stOffline = 0x400, 0x80
		L = append(L, impWin{Nome: nome, Porta: porta, Drv: windows.UTF16PtrToString(x.driver), Fora: x.atrib&usarOffline != 0 || x.estado&stOffline != 0, Pad: nome == pad})
	}
	return L, nil
}

func imprimeWindows(nome string, b []byte) error {
	pn, e := windows.UTF16PtrFromString(nome)
	if e != nil {
		return errors.New("nome de impressora inválido")
	}
	var h windows.Handle
	if r, _, e := pOpen.Call(uintptr(unsafe.Pointer(pn)), uintptr(unsafe.Pointer(&h)), 0); r == 0 {
		return errors.New("o Windows não abriu a impressora: " + motivo(e))
	}
	defer pClose.Call(uintptr(h))
	// driver do tipo novo (versão 4) recebe os dados diretos com outro nome
	tipo := "RAW"
	var cab uint32
	pDriver.Call(uintptr(h), 0, 2, 0, 0, uintptr(unsafe.Pointer(&cab)))
	if cab > 0 {
		d := make([]uint64, cab/8+1)
		if r, _, _ := pDriver.Call(uintptr(h), 0, 2, uintptr(unsafe.Pointer(&d[0])), uintptr(cab), uintptr(unsafe.Pointer(&cab))); r != 0 && uint32(d[0]) >= 4 {
			tipo = "XPS_PASS"
		}
	}
	doc, _ := windows.UTF16PtrFromString("Bancada")
	tp, _ := windows.UTF16PtrFromString(tipo)
	di := docInfo{nome: doc, tipo: tp}
	if r, _, e := pStartDoc.Call(uintptr(h), 1, uintptr(unsafe.Pointer(&di))); r == 0 {
		return errors.New("o Windows não aceitou a impressão: " + motivo(e))
	}
	falha := func(e error) error {
		pAbort.Call(uintptr(h))
		return errors.New("a impressão parou no meio: " + motivo(e))
	}
	if r, _, e := pStartPage.Call(uintptr(h)); r == 0 {
		return falha(e)
	}
	for i := 0; i < len(b); {
		f := min(i+32768, len(b))
		var k uint32
		r, _, e := pWrite.Call(uintptr(h), uintptr(unsafe.Pointer(&b[i])), uintptr(f-i), uintptr(unsafe.Pointer(&k)))
		if r == 0 || k == 0 {
			return falha(e)
		}
		i += int(k)
	}
	pEndPage.Call(uintptr(h))
	if r, _, e := pEndDoc.Call(uintptr(h)); r == 0 {
		return errors.New("o Windows não terminou a impressão: " + motivo(e))
	}
	return nil
}
