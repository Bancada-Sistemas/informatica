#!/bin/sh
# monta o programa do Windows e o programa.json (versão, conferência e posição dos ícones)
set -e
cd "$(dirname "$0")"
gofmt -l . | grep -v vendor && exit 1 || true
V=$(sed -n 's/^var versao = "\(.*\)"$/\1/p' main.go)
python3 icone/monta.py syso "$V"
CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -mod=vendor -trimpath -ldflags "-s -w -H windowsgui" -o ../BancadaImpressao.exe .
printf '{"versao":"%s","sha256":"%s","bytes":%s,"icones":%s}\n' "$V" "$(sha256sum ../BancadaImpressao.exe | cut -d' ' -f1)" "$(stat -c %s ../BancadaImpressao.exe)" "$(python3 icone/monta.py acha ../BancadaImpressao.exe)" > ../programa.json
cat ../programa.json
