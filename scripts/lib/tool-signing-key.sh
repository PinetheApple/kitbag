readonly P256_OID='ASN1 OID: prime256v1'

env_signing_key_pem() {
  base64 -d <<<"$TOOLS_SIGNING_KEY"
}

is_p256_private_key() {
  openssl pkey -noout -text -in "$1" 2>/dev/null | grep -F "$P256_OID" >/dev/null
}
