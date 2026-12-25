#!/usr/bin/env python3
"""Static port/exposure checks against exact upstream file, not Docker runtime validation."""
import pathlib, sys, hashlib, yaml
class Loader(yaml.SafeLoader): pass
Loader.add_constructor("!override", lambda loader,node: loader.construct_sequence(node))
Loader.add_constructor("!reset", lambda loader,node: loader.construct_sequence(node))
basefile=pathlib.Path(sys.argv[1]).resolve()/"docker-compose.yml"
assert hashlib.sha256(basefile.read_bytes()).hexdigest()=="77f09023b06e58c4bfa5ed000df0604522c36c4e3055836ddda047585dda04d8"
base=yaml.load(basefile.read_text(),Loader=Loader)
overlay=yaml.load(pathlib.Path(__file__).with_name("compose.staging.yml").read_text(),Loader=Loader)
ports={name:value.get("ports",[]) for name,value in base["services"].items()}
for name,value in overlay["services"].items():
    if "ports" in value: ports[name]=value["ports"]
assert {k:v for k,v in ports.items() if v}=={"api-gw":["127.0.0.1:8000:8000/tcp"],"majclinic":["127.0.0.1:3000:3000/tcp"]}
assert all(s.get("network_mode")!="host" for s in base["services"].values())
assert all(s.get("network_mode")!="host" for s in overlay["services"].values())
assert overlay["services"]["majclinic"]["read_only"] is True
assert overlay["services"]["majclinic"]["environment"]["MAJ_DEPLOYMENT_MODE"]=="isolated-synthetic"
assert "SERVICE_ROLE_KEY" not in overlay["services"]["majclinic"]["environment"]
assert overlay["services"]["auth"]["environment"]["GOTRUE_DISABLE_SIGNUP"]=="true"
print("Verified static overlay against pinned upstream: only app and gateway loopback ports; no host networking or public DB ports.")
