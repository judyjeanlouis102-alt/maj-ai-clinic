#!/usr/bin/env python3
"""Generate a fresh synthetic-only environment. No network or cloud API calls."""
import argparse, base64, hashlib, hmac, json, os, pathlib, re, secrets, time
PIN = "9a003b4ac08434d9b2cdce9d024ebf3785f653ca"
HASHES = {"docker-compose.yml":"77f09023b06e58c4bfa5ed000df0604522c36c4e3055836ddda047585dda04d8",
          ".env.example":"2013e23acbbdce72792689dce22893be7cc9b9b440b4919a7d14f9476a73b9cb"}
def b64(data): return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")
def jwt(secret, role):
    now=int(time.time())
    head=b64(b'{"alg":"HS256","typ":"JWT"}')
    payload=b64(json.dumps({"role":role,"iss":"supabase","iat":now,"exp":now+86400*90},separators=(",",":")).encode())
    signed=f"{head}.{payload}"
    return signed+"."+b64(hmac.new(secret.encode(),signed.encode(),hashlib.sha256).digest())
def prepare(upstream, app, out, node_image):
    upstream,app,out=map(pathlib.Path,(upstream,app,out))
    if not re.fullmatch(r"node:[a-zA-Z0-9._-]+@sha256:[a-f0-9]{64}",node_image):
        raise ValueError("Provide a verified official Node image with digest.")
    if not app.is_absolute() or not (app/"deploy/aws/Dockerfile").is_file() or not re.fullmatch(r"[A-Za-z0-9_./-]+",str(app)):
        raise ValueError("App checkout must be an absolute simple path containing Dockerfile.")
    for name,expected in HASHES.items():
        if hashlib.sha256((upstream/name).read_bytes()).hexdigest()!=expected:
            raise ValueError("Unexpected upstream source file: "+name)
    source=(upstream/".env.example").read_text()
    # Each environment is distinct, with random secrets; no vendor credentials supplied.
    secret=secrets.token_hex(32)
    fresh={
      "POSTGRES_PASSWORD":secrets.token_hex(32),"JWT_SECRET":secret,
      "ANON_KEY":jwt(secret,"anon"),"SERVICE_ROLE_KEY":jwt(secret,"service_role"),
      "DASHBOARD_USERNAME":"maj-admin-"+secrets.token_hex(6),"DASHBOARD_PASSWORD":secrets.token_hex(32),
      "SECRET_KEY_BASE":secrets.token_hex(48),"REALTIME_DB_ENC_KEY":secrets.token_hex(8),
      "VAULT_ENC_KEY":secrets.token_hex(16),"PG_META_CRYPTO_KEY":secrets.token_hex(32),
      "LOGFLARE_PUBLIC_ACCESS_TOKEN":secrets.token_hex(32),"LOGFLARE_PRIVATE_ACCESS_TOKEN":secrets.token_hex(32),
      "S3_PROTOCOL_ACCESS_KEY_ID":secrets.token_hex(16),"S3_PROTOCOL_ACCESS_KEY_SECRET":secrets.token_hex(32),
      "MINIO_ROOT_PASSWORD":secrets.token_hex(32),"POOLER_TENANT_ID":"maj-synthetic-"+secrets.token_hex(6),
      "STORAGE_TENANT_ID":"maj-synthetic-"+secrets.token_hex(6),
      "SUPABASE_PUBLIC_URL":"http://127.0.0.1:8000","API_EXTERNAL_URL":"http://127.0.0.1:8000/auth/v1",
      "SITE_URL":"http://127.0.0.1:3000","ADDITIONAL_REDIRECT_URLS":"","JWT_EXPIRY":"900",
      "DISABLE_SIGNUP":"true","ENABLE_EMAIL_SIGNUP":"true","ENABLE_ANONYMOUS_USERS":"false",
      "ENABLE_EMAIL_AUTOCONFIRM":"false","ENABLE_PHONE_SIGNUP":"false","ENABLE_PHONE_AUTOCONFIRM":"false",
      "SMTP_ADMIN_EMAIL":"no-mail@example.invalid","SMTP_HOST":"127.0.0.1","SMTP_PORT":"2525",
      "SMTP_USER":"","SMTP_PASS":"","SMTP_SENDER_NAME":"MAJ-Synthetic",
      "OPENAI_API_KEY":"","FUNCTIONS_VERIFY_JWT":"true","PGRST_DB_SCHEMAS":"public",
      "STUDIO_DEFAULT_ORGANIZATION":"MAJ-Synthetic","STUDIO_DEFAULT_PROJECT":"MAJClinic-Synthetic",
      "MAJ_APP_DIR":str(app),"MAJ_NODE_IMAGE":node_image,
    }
    seen=set()
    lines=[]
    # Retain only assignments, not commented sample secrets.
    for line in source.splitlines():
        if not re.match(r"^[A-Za-z0-9_]+=",line): continue
        name,value=line.split("=",1)
        if name in seen: raise ValueError("Duplicate upstream key "+name)
        seen.add(name)
        lines.append(name+"="+fresh.get(name,value))
    for name,value in fresh.items():
        if name not in seen: lines.append(name+"="+value)
    # Refuse overwriting or symlinks; use a restricted parent directory.
    out.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
    if out.parent.stat().st_mode & 0o077: raise ValueError("Output directory must be private (0700).")
    flags=os.O_WRONLY|os.O_CREAT|os.O_EXCL
    if hasattr(os,"O_NOFOLLOW"): flags|=os.O_NOFOLLOW
    with os.fdopen(os.open(out,flags,0o600),"w") as f:
        f.write("\n".join(lines)+"\n")
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--upstream",required=True);p.add_argument("--app",required=True);p.add_argument("--output",required=True)
    p.add_argument("--node-image",required=True)
    args=p.parse_args()
    prepare(args.upstream,args.app,args.output,args.node_image)
    print("Fresh synthetic-only environment written with mode 0600. No resources created; do not commit.")
if __name__=="__main__":main()
