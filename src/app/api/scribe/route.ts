// Retired: this legacy endpoint must never send free text to a generic vendor.
export async function POST(){
  return Response.json({error:"Use the separately approved Clinical Scribe workspace."},{status:503,headers:{"Cache-Control":"no-store"}});
}
