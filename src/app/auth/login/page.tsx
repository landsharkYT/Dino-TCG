import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { currentDesigner } from "@/lib/auth";
export const metadata = { title: "Log in" };
export default async function LoginPage({
  searchParams,
}: PageProps<"/auth/login">) {
  const query = await searchParams;
  if (query.reauth !== "1" && (await currentDesigner())) redirect("/editor");
  return <LoginForm />;
}
