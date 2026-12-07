#!/usr/bin/env bash
# Generates the x509_san_dns verifier certificate for the host the mock is reachable on:
# san-dns-verifier-cert.pem (x5c[0], SAN = the host) and san-dns-verifier-key.pem (signs with ES256).
# Needs the Root CA from generate-san-dns-root-ca.sh. Test material only; the files stay local (gitignored).
#
# The host is the first argument, or else the host of the mock's baseUrl (BASE_URL env var, or constants.js),
# so the certificate always matches the client_id and response_uri the mock builds. Run it again whenever
# the host changes (for example a new localtunnel URL), then restart the mock.
#
#   x509/generate-san-dns-certificates.sh                       # host of the mock's baseUrl
#   x509/generate-san-dns-certificates.sh my-verifier.loca.lt   # an explicit host
set -euo pipefail
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'

cd "$(dirname "$0")"

fail() {
  echo "$1" >&2
  exit 1
}

if [[ ! -f san-dns-root-ca-key.pem || ! -f san-dns-root-ca-cert.pem ]]; then
  fail "Root CA not found, run x509/generate-san-dns-root-ca.sh first."
fi

host="${1:-}"
if [[ -z "$host" ]]; then
  command -v node >/dev/null || fail "node not found, pass the host as the first argument."
  base_url="$(node -p "require('../constants').baseUrl")"
  [[ "$base_url" == https://* ]] ||
    fail "baseUrl is '$base_url' but x509_san_dns needs an https URL (localtunnel or ngrok). Set BASE_URL, or pass the host as the first argument."
  host="${base_url#https://}"
  host="${host%%/*}"
  host="${host%%:*}"
fi

host="$(printf '%s' "$host" | tr '[:upper:]' '[:lower:]')"
label='[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?'
if [[ ${#host} -gt 253 || ! "$host" =~ ^${label}(\.${label})*$ ]]; then
  fail "'$host' is not a valid host name (no scheme, port, path or wildcard)."
fi

# A relative path, as a Windows openssl cannot open the /tmp path of Git Bash
work_dir="$(mktemp -d ./.san-dns-work.XXXXXX)"
trap 'rm -rf "$work_dir"' EXIT

umask 077
openssl ecparam -name prime256v1 -genkey -noout | openssl pkcs8 -topk8 -nocrypt -out san-dns-verifier-key.pem
openssl req -new -key san-dns-verifier-key.pem \
  -subj "/C=IN/O=Inji Mock Services/CN=Inji Mock Verifier" \
  -out "$work_dir/verifier.csr"

cat > "$work_dir/verifier-extensions.cnf" <<EOF
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature
subjectAltName=DNS:$host
EOF

openssl x509 -req -sha256 -days 365 \
  -in "$work_dir/verifier.csr" \
  -CA san-dns-root-ca-cert.pem -CAkey san-dns-root-ca-key.pem \
  -set_serial "0x$(openssl rand -hex 16)" \
  -extfile "$work_dir/verifier-extensions.cnf" \
  -out san-dns-verifier-cert.pem

echo "client_id: x509_san_dns:$host"
echo "response_uri host must be $host, so start the mock with this host as its baseUrl and restart it."
