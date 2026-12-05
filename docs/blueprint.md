# **App Name**: Club — Domine a Cena

Plataforma para casas noturnas (clubes) publicarem sua agenda de eventos e gerenciarem listas de convidados, aniversariantes e a portaria. Publicada em `club.wabes.com.br`; cada clube pode usar também um domínio próprio.

## Core Features:

- Perfil do Clube: Cada clube tem uma página pública (`/clubes/{slug}` ou domínio próprio) com foto de perfil, capa, bio, endereço, tags, redes sociais, WhatsApp e uma seção de links ("Veja mais").
- Agenda de Eventos: O clube cadastra seus eventos (título, data, local, cidade, descrição, flyer e link). Cada evento tem a sua própria página, com botões para entrar nas listas e compartilhar.
- Listas de Convidados: O admin cria listas para cada evento, que podem ser públicas (o botão aparece na página do evento) ou privadas (só quem tem o link entra). Cada lista pode ter limite de nomes e um horário para fechar, e pode ser encerrada, reaberta ou exportada.
- Lista VIP Automática: Ao ativar a opção "Lista VIP" num evento, a lista é criada sozinha, com uma regra própria (ex.: "free até 00h").
- Ingresso com QR Code: Quem coloca o nome numa lista recebe um ingresso com QR code (`CLUBVIP:<evento>:<lista>:<convidado>`), e o aparelho guarda os QR codes enviados.
- Aniversariantes: O próprio cliente cria a sua lista de aniversário: escolhe a festa, informa os dados e manda uma foto. A lista tem uma imagem de compartilhamento gerada automaticamente, e o clube define as regras e os benefícios. Existe também uma página pública com os aniversariantes de cada festa.
- Portaria (Check-in): As hostesses entram com login e senha criados pelo admin, leem o QR code ou buscam o nome e confirmam a entrada do convidado.
- Painel do Administrador: O dono do clube edita o perfil, a agenda, as listas, os links, a equipe da portaria e o domínio próprio.
- Painel Super Admin: Gerencia todos os clubes da plataforma: ativar, desativar, verificar e excluir, editar o perfil e a agenda de qualquer clube.
- Descoberta: A página inicial mostra eventos em destaque e clubes em destaque, novos e outros. Há também páginas para buscar clubes (`/clubes`) e eventos (`/eventos`).
- Contas: Login por e-mail e senha ou pelo Google. Quem se cadastra cria o perfil do seu local.

## Style Guidelines:

- Tema escuro em toda a plataforma: fundo quase preto (`hsl(0 0% 2%)`), cards em cinza grafite (`hsl(240 3.8% 12%)`) e texto quase branco.
- Cor primária: branco (`hsl(0 0% 98%)`), com texto escuro sobre ela. Visual monocromático, sem cores de destaque; o vermelho fica só para erros e ações destrutivas.
- Fonte: Inter, para todo o texto (leitura confortável em telas pequenas).
- Títulos em caixa alta, em negrito e com espaçamento de letras ajustado.
- Bordas arredondadas (raio de 1rem), botões em formato de pílula e divisórias tracejadas entre as seções.
- Ícones lineares (lucide-react).
- Pensado primeiro para o celular: os convidados e as hostesses usam o app principalmente pelo telefone.
