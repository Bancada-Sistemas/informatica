//go:build windows

package main

import (
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

const (
	chaveRun = `Software\Microsoft\Windows\CurrentVersion\Run`
	chaveUn  = `Software\Microsoft\Windows\CurrentVersion\Uninstall\BancadaImpressao`
	nomeReg  = "BancadaImpressao"
)

func arqChave() string { return filepath.Join(pasta(), "chave.txt") }
func pasta() string    { return filepath.Join(os.Getenv("LOCALAPPDATA"), "BancadaImpressao") }
func aviso(t string, icone uint32) int32 {
	a, _ := windows.UTF16PtrFromString(t)
	b, _ := windows.UTF16PtrFromString("Bancada Impressão")
	r, _ := windows.MessageBox(0, a, b, icone|windows.MB_SETFOREGROUND)
	return r
}

const regraFw = "Bancada Impressao"

func semJanela(c *exec.Cmd) *exec.Cmd {
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	return c
}

func oculto(linha string) error {
	c := exec.Command("cmd")
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CmdLine: linha}
	return c.Run()
}

// pede ao Windows (tela “Deseja permitir…”) e espera terminar
func comoAdministrador(args string) bool {
	verbo, _ := windows.UTF16PtrFromString("runas")
	arq, _ := windows.UTF16PtrFromString(filepath.Join(os.Getenv("SystemRoot"), "System32", "cmd.exe"))
	par, _ := windows.UTF16PtrFromString(args)
	return windows.ShellExecute(0, verbo, arq, par, nil, windows.SW_HIDE) == nil
}
func temRegra() bool {
	return oculto(`cmd /c netsh advfirewall firewall show rule name="`+regraFw+`" >nul`) == nil
}

// libera só este programa, só nesta porta e só para aparelhos da mesma rede
func liberaRede(alvo string) bool {
	if temRegra() {
		return true
	}
	comoAdministrador(`/c netsh advfirewall firewall add rule name="` + regraFw + `" dir=in action=allow program="` + alvo + `" protocol=TCP localport=` + porta + ` remoteip=localsubnet profile=any`)
	for range 20 {
		time.Sleep(500 * time.Millisecond)
		if temRegra() {
			return true
		}
	}
	return false
}

// fecha a cópia que estiver rodando a partir da pasta instalada (e só ela)
func fechaAnterior(alvo string) {
	s, e := windows.CreateToolhelp32Snapshot(windows.TH32CS_SNAPPROCESS, 0)
	if e != nil {
		return
	}
	defer windows.CloseHandle(s)
	var p windows.ProcessEntry32
	p.Size = uint32(unsafe.Sizeof(p))
	for e = windows.Process32First(s, &p); e == nil; e = windows.Process32Next(s, &p) {
		if p.ProcessID == uint32(os.Getpid()) || !strings.EqualFold(windows.UTF16ToString(p.ExeFile[:]), filepath.Base(alvo)) {
			continue
		}
		h, e2 := windows.OpenProcess(windows.PROCESS_TERMINATE|windows.PROCESS_QUERY_LIMITED_INFORMATION|windows.SYNCHRONIZE, false, p.ProcessID)
		if e2 != nil {
			continue
		}
		b := make([]uint16, 1024)
		n := uint32(len(b))
		if windows.QueryFullProcessImageName(h, 0, &b[0], &n) == nil && strings.EqualFold(windows.UTF16ToString(b[:n]), alvo) {
			windows.TerminateProcess(h, 0)
			windows.WaitForSingleObject(h, 5000)
		}
		windows.CloseHandle(h)
	}
}

func copia(de, para string) error {
	a, e := os.Open(de)
	if e != nil {
		return e
	}
	defer a.Close()
	var b *os.File
	for i := 0; i < 15; i++ {
		if b, e = os.Create(para); e == nil {
			break
		}
		time.Sleep(200 * time.Millisecond)
	}
	if e != nil {
		return e
	}
	if _, e = io.Copy(b, a); e != nil {
		b.Close()
		return e
	}
	return b.Close()
}

func registraApp(alvo string) {
	if u, _, e := registry.CreateKey(registry.CURRENT_USER, chaveUn, registry.SET_VALUE); e == nil {
		u.SetStringValue("DisplayName", "Bancada Impressão")
		u.SetStringValue("DisplayVersion", versao)
		u.SetStringValue("Publisher", "Bancada")
		ico := alvo
		if _, e := os.Stat(arqIco()); e == nil {
			ico = arqIco()
		}
		u.SetStringValue("DisplayIcon", ico)
		u.SetStringValue("UninstallString", `"`+alvo+`" /remover`)
		u.SetDWordValue("NoModify", 1)
		u.SetDWordValue("NoRepair", 1)
		u.Close()
	}
}

func instalar(eu, alvo string) (bool, error) {
	if e := os.MkdirAll(pasta(), 0o755); e != nil {
		return false, e
	}
	fechaAnterior(alvo)
	if e := copia(eu, alvo); e != nil {
		return false, e
	}
	k, _, e := registry.CreateKey(registry.CURRENT_USER, chaveRun, registry.SET_VALUE)
	if e != nil {
		return false, e
	}
	e = k.SetStringValue(nomeReg, `"`+alvo+`"`)
	k.Close()
	if e != nil {
		return false, e
	}
	// aparece em Aplicativos instalados, para remover como qualquer programa
	registraApp(alvo)
	// a liberação vem antes de abrir, para o Windows não fazer uma segunda pergunta
	lib := liberaRede(alvo)
	return lib, exec.Command(alvo).Start()
}

// sim = já confirmado na tela Aparelhos do Bancada
func remover(alvo string, sim bool) {
	if !sim && aviso("Remover o Bancada Impressão deste computador?\n\nAs impressoras pelo IP deixam de funcionar no Bancada.", windows.MB_YESNO|windows.MB_ICONQUESTION) != 6 {
		return
	}
	fechaAnterior(alvo)
	if k, e := registry.OpenKey(registry.CURRENT_USER, chaveRun, registry.SET_VALUE); e == nil {
		k.DeleteValue(nomeReg)
		k.Close()
	}
	registry.DeleteKey(registry.CURRENT_USER, chaveUn)
	if temRegra() {
		comoAdministrador(`/c netsh advfirewall firewall delete rule name="` + regraFw + `"`)
	}
	for _, a := range []string{arqChave(), arqSit(), arqNovo(), arqAntigo(), arqBin(), arqIco(), arqPonte(), arqFeitos()} {
		os.Remove(a)
	}
	if !sim {
		aviso("Bancada Impressão removido.", windows.MB_ICONINFORMATION)
	}
	// o próprio arquivo só pode ser apagado depois que este programa fechar
	c := exec.Command("cmd", "/c", "ping -n 3 127.0.0.1 >nul & del \""+alvo+"\" & rmdir \""+pasta()+"\"")
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CmdLine: `cmd /c ping -n 3 127.0.0.1 >nul & del "` + alvo + `" & rmdir "` + pasta() + `"`}
	c.Dir = os.TempDir() // fora da pasta que vai ser apagada
	c.Start()
}

// true = já fez o que tinha de fazer e pode fechar
func iniciar() bool {
	eu, e := os.Executable()
	if e != nil || os.Getenv("LOCALAPPDATA") == "" {
		return false
	}
	alvo := filepath.Join(pasta(), "BancadaImpressao.exe")
	if len(os.Args) > 1 && os.Args[1] == "/remover" {
		remover(alvo, len(os.Args) > 2 && os.Args[2] == "/sim")
		return true
	}
	if strings.EqualFold(eu, alvo) {
		registraApp(alvo) // depois de atualizar, o Windows mostra a versão certa
		return false
	}
	aviso("O Bancada Impressão vai ser instalado neste computador.\n\nO Windows pode perguntar se você permite uma alteração. Toque em Sim: é a liberação para os celulares da loja imprimirem por aqui.", windows.MB_ICONINFORMATION)
	liberada, e := instalar(eu, alvo)
	if e != nil {
		mudaSit(func(s *situacao) {
			s.Erro, s.ErroEm, s.Para = "a instalação não terminou: "+e.Error(), time.Now().UnixMilli(), versao
		})
		aviso("Não consegui instalar: "+e.Error()+"\n\nFeche este aviso e abra o arquivo de novo. Se continuar, no Bancada, em Configurações › Aparelhos, toque em Excluir e baixe outra vez.", windows.MB_ICONERROR)
		return true
	}
	if !respondeVersao(versao, 20*time.Second) {
		aviso("O Bancada Impressão foi instalado, mas não respondeu.\n\nReinicie o computador. Se continuar, no Bancada, em Configurações › Aparelhos, toque em Excluir e baixe outra vez. O antivírus também pode estar bloqueando.", windows.MB_ICONERROR)
		return true
	}
	mudaSit(func(s *situacao) { s.Erro, s.ErroEm, s.Para, s.Vezes = "", 0, "", 0 })
	fim := "\n\nEle abre sozinho quando você entra no Windows. Volte ao Bancada, em Configurações › Aparelhos, e toque em Já instalei."
	if liberada {
		aviso("Bancada Impressão instalado."+fim, windows.MB_ICONINFORMATION)
	} else {
		aviso("Bancada Impressão instalado, mas sem a permissão de rede.\n\nAs impressoras funcionam neste computador. Para os celulares imprimirem, abra este arquivo de novo e toque em Sim."+fim, windows.MB_ICONWARNING)
	}
	return true
}
