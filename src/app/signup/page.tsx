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
                <CardTitle>Criar conta</CardTitle>
                <CardDescription>
                    Seus nomes nas listas e seus QR codes num lugar só. Tem uma casa? <a href="/para-casas" className="underline">Peça para montar a sua</a>.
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
