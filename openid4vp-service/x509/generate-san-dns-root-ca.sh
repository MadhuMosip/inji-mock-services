#!/usr/bin/env bash
# One-time setup for x509_san_dns: creates a private Root CA, san-dns-root-ca-cert.pem (the wallet trusts it) and
# san-dns-root-ca-key.pem (signs the verifier certificate). Test material only; both files stay local (gitignored).
# Unlike the x509_hash script, the CA key is kept, so generate-san-dns-certificates.sh can issue a certificate
# for whichever host you tunnel the mock through.
set -euo pipefail
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'

cd "$(dirname "$0")"

if [[ -e san-dns-root-ca-key.pem || -e san-dns-root-ca-cert.pem ]]; then
  echo "san-dns-root-ca-key.pem / san-dns-root-ca-cert.pem already exist, not overwriting them." >&2
  echo "Delete both files first if you really want a new Root CA (the wallet must then trust the new one)." >&2
  exit 1
fi

umask 077
openssl ecparam -name prime256v1 -genkey -noout -out san-dns-root-ca-key.pem
openssl req -x509 -new -sha256 -days 3650 \
  -key san-dns-root-ca-key.pem \
  -subj "/C=IN/O=Inji Mock Services/CN=Inji Mock SAN DNS Root CA" \
  -addext "basicConstraints=critical,CA:TRUE" \
  -addext "keyUsage=critical,keyCertSign,cRLSign" \
  -out san-dns-root-ca-cert.pem

echo "Created x509/san-dns-root-ca-cert.pem and x509/san-dns-root-ca-key.pem (keep the key private, never commit it)."
echo
echo "Add this to the wallet trust anchors (mosip.inji.openid4vpVerifierTrustAnchors is a JSON array of these):"
openssl x509 -in san-dns-root-ca-cert.pem -outform DER | openssl base64 -A
echo
echo
echo "Next: x509/generate-san-dns-certificates.sh"
