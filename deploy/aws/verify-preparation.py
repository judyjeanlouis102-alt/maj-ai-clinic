#!/usr/bin/env python3
"""Verify the fresh-env generator with pinned upstream files; never prints keys."""
import base64, hashlib, hmac, importlib.util, json, pathlib, stat, sys, tempfile
spec=importlib.util.spec_from_file_location("prepare",pathlib.Path(__file__).with_name("prepare-staging.py"))
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
up=pathlib.Path(sys.argv[1]).resolve()
app=pathlib.Path(__file__).resolve().parents[2]
# This digest is a deliberately nondeployable unit-test fixture, never an image reference for an actual launch.
fixture="node:fixture@sha256:"+"0"*64
with tempfile.TemporaryDirectory() as directory:
    root=pathlib.Path(directory)
    a,b=root/"first.env",root/"second.env"
    mod.prepare(up,app,a,fixture);mod.prepare(up,app,b,fixture)
    assert stat.S_IMODE(a.stat().st_mode)==0o600
    vals=lambda p:dict(line.split("=",1) for line in p.read_text().splitlines() if "=" in line)
    va,vb=vals(a),vals(b)
    assert va["JWT_SECRET"]!=vb["JWT_SECRET"] and va["POSTGRES_PASSWORD"]!=vb["POSTGRES_PASSWORD"]
    for name,role in [("ANON_KEY","anon"),("SERVICE_ROLE_KEY","service_role")]:
        h,p,s=va[name].split(".")
        assert json.loads(base64.urlsafe_b64decode(p+"="*(-len(p)%4)))["role"]==role
        assert s==mod.b64(hmac.new(va["JWT_SECRET"].encode(),(h+"."+p).encode(),hashlib.sha256).digest())
    assert va["DISABLE_SIGNUP"]=="true" and va["ENABLE_ANONYMOUS_USERS"]=="false"
    assert va["OPENAI_API_KEY"]=="" and va["SMTP_HOST"]=="127.0.0.1"
    assert va["SUPABASE_PUBLIC_URL"]=="http://127.0.0.1:8000"
    try: mod.prepare(up,app,a,fixture)
    except FileExistsError:pass
    else:raise AssertionError("Overwrite should fail")
    try: mod.prepare(up,app,root/"bad", "node:latest")
    except ValueError:pass
    else:raise AssertionError("Mutable Node image should fail")
print("Environment preparation verified: private mode, unique secure secrets, signed role keys, explicit synthetic config, overwrite refusal and immutable image input.")
