'use client';
import { AuthForm } from "@/components/auth-form";
import { Header } from "@/components/header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SignUpPage() {
  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />
      <main className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
            <CardHeader>
                <CardTitle>Crie sua Conta</CardTitle>
                <CardDescription>
                    Cadastre-se para criar e gerenciar seu perfil de DJ.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <AuthForm authType="signup" />
            </CardContent>
        </Card>
      </main>
    </div>
  );
}
