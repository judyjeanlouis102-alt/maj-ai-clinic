import Workspace from "@/components/ClinicWorkspace";
export const metadata = { title: "MAJClinic | Practice Workspace", robots: {index:false,follow:false} };
export default async function WorkspacePage({searchParams}: {searchParams:Promise<{view?:string}>}) {
  const {view}=await searchParams;
  return <Workspace initialView={view}/>;
}
