'use client';
import { AuthForm } from "@/components/auth-form";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SignUpPage() {
  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />
      <main className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-black">
            <CardHeader>
                <CardTitle>Cadastre sua casa</CardTitle>
                <CardDescription>
                    Conta do dono da casa: crie e gerencie o perfil, a agenda, as listas e o cardápio do seu estabelecimento.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <AuthForm authType="signup" />
            </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
