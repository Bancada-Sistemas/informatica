#!/bin/sh
# monta o programa do Windows e o programa.json (versão e conferência que a atualização automática usa)
set -e
cd "$(dirname "$0")"
gofmt -l . | grep -v vendor && exit 1 || true
CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -mod=vendor -trimpath -ldflags "-s -w -H windowsgui" -o ../BancadaImpressao.exe .
V=$(sed -n 's/^var versao = "\(.*\)"$/\1/p' main.go)
printf '{"versao":"%s","sha256":"%s","bytes":%s}\n' "$V" "$(sha256sum ../BancadaImpressao.exe | cut -d' ' -f1)" "$(stat -c %s ../BancadaImpressao.exe)" > ../programa.json
cat ../programa.json
