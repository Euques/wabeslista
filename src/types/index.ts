
'use client';
import type { Timestamp } from 'firebase/firestore';
import { z } from 'zod';

export interface LinkItem {
    title: string;
    url: string;
}

/** Item do cardápio da casa. */
export interface MenuItem {
    id: string;
    name: string;
    category: string;
    /** Preço em reais (ex.: 24.9). null/ausente = sem preço. */
    price?: number | null;
    description?: string;
    /** Foto no Storage (URL). */
    photoUrl?: string;
    /** false = escondido do cardápio (ex.: acabou). Ausente = disponível. */
    available?: boolean;
    /** true = aparece também em "Destaques", no topo do cardápio (de qualquer categoria). */
    featured?: boolean;
    /** Posição dentro de "Destaques" (organizada no admin). Ausente = na ordem do cardápio. */
    featuredOrder?: number;
    /** Opções do produto (ex.: caipirinha de limão, abacaxi, morango). */
    options?: string[];
    /** Opções esgotadas (desligadas pelo gerente): somem do cardápio até religar. */
    optionsOff?: string[];
}

/**
 * Promoção: um item do cardápio com outro preço em dias e horários escolhidos.
 * Horário cruzando a meia-noite (ex.: 22:00 às 02:00) vale até a madrugada seguinte.
 */
export interface Promotion {
    id: string;
    /** id do item do cardápio */
    itemId: string;
    /** Preço da promoção em reais */
    price: number;
    /** Dias da semana (0 = domingo ... 6 = sábado), no horário de Brasília */
    days: number[];
    /** Início e fim, "HH:mm". Fim menor ou igual ao início = termina no dia seguinte. */
    start: string;
    end: string;
    /** false = pausada (fica salva, mas não aparece). Ausente = valendo. */
    active?: boolean;
}

/** Tipos de slide da TV da casa. */
export type TvSlideKind = 'tonight' | 'promotions' | 'upcoming' | 'menu' | 'vip' | 'birthdays';

/** Configuração da página /tv (aba "Configurar TV" do painel). */
export interface TvSettings {
    /** Slides ligados (ausente = ligado). */
    slides?: Partial<Record<TvSlideKind, boolean>>;
    /** Segundos de cada slide. */
    seconds?: number;
    /** Quantos itens de cada categoria passam na TV, um por vez (ausente = 5). */
    itemsPerSlide?: Partial<Record<TvSlideKind, number>>;
}

/** Botão do "Sobre" (ex.: Locação): abre o WhatsApp da casa com a mensagem, ou um link. */
export interface ClubAboutAction {
    id: string;
    label: string;
    /** Mensagem já escrita no WhatsApp da casa */
    message?: string;
    /** Link (em vez do WhatsApp) */
    url?: string;
}

/** Dado da casa no "Sobre" (ex.: Capacidade — 400 pessoas). */
export interface ClubAboutFact {
    label: string;
    value: string;
}

export interface ClubAbout {
    /** Fotos do slide (na ordem) */
    photos?: string[];
    actions?: ClubAboutAction[];
    facts?: ClubAboutFact[];
}

export interface NightclubProfile {
    id: string;
    /** Administradores da casa (o super admin escolhe o dono). Sem a lista: a conta com o ID da casa. */
    adminUids?: string[];
    slug: string;
    customDomain?: string;
    name: string;
    email: string | null;
    bio?: string;
    address?: string;
    tags?: string[];
    location?: string;
    profilePictureUrl?: string;
    coverPhotoUrl?: string;
    socials?: {
        instagram?: string;
        facebook?: string;
        tiktok?: string;
        spotify?: string;
        soundcloud?: string;
        twitter?: string;
        youtube?: string;
    };
    whatsapp?: string;
    /** Telefone para ligar (ausente = o WhatsApp). */
    phone?: string;
    /** Taxa da plataforma sobre cada ingresso, em % (só o super admin muda). Ausente = 0. */
    ticketFeePercent?: number;
    /** E-mail mostrado na página (vazio = não mostra; "email" é o login do cadastro). */
    contactEmail?: string;
    verified?: boolean;
    isActive?: boolean;
    isSuperAdmin?: boolean;
    eventCount?: number;
    links?: LinkItem[];
    linksAccordionOpen?: boolean;
    /** Parte institucional do "Sobre" (fotos da casa, botões de contato e dados). Só aparece o que a casa preencher. */
    about?: ClubAbout;
    /** Cardápio escondido da página pública (o dono está ajustando). Ausente = visível. */
    menuHidden?: boolean;
    /** Cardápio começa aberto na página da casa. */
    menuAccordionOpen?: boolean;
    /** Agenda começa aberta na página da casa. Ausente = aberta (padrão antigo). */
    agendaAccordionOpen?: boolean;
    /** Cardápio da casa (ordem = ordem de exibição; categorias na ordem em que aparecem). */
    menu?: MenuItem[];
    /** Promoções do cardápio (aparecem acima dos destaques e nos eventos do dia). */
    promotions?: Promotion[];
    /** Logo com o nome da casa (fundo transparente), no lugar do nome em texto no cabeçalho. */
    headerLogoUrl?: string;
    /** Slides das TVs da casa (página /tv). Ausente = padrão (todos ligados, 12s). */
    tv?: TvSettings;
    lastEventUpdate?: Timestamp | string;
    createdAt?: Timestamp | string;
}

export interface Event {
    id: string;
    clubProfileId: string;
    clubName: string;
    clubSlug: string;
    clubCustomDomain?: string;
    clubProfilePictureUrl?: string;
    clubIsVerified?: boolean;
    clubEventCount?: number;
    /** Cópia do endereço do perfil (salva junto com o evento). Preenchido = os cards não mostram local nem cidade. */
    clubAddress?: string;
    title: string;
    /** Linha abaixo do título nos cards (gênero, cidade, chamada...). Vazio = mostra Lista VIP / Ingressos. */
    subtitle?: string;
    date: Timestamp | string;
    /** Término da festa (pode ser na madrugada seguinte). Ausente (eventos antigos) = início + 5h. */
    endDate?: Timestamp | string | null;
    venue: string;
    /** Campo antigo (não é mais editado no formulário; eventos antigos ainda têm). */
    city?: string;
    address?: string;
    description?: string;
    flyerUrl?: string;
    url?: string;
    lastUpdatedAt?: Timestamp | string;
    /** Clientes podem criar lista de aniversário nesta festa. Ausente = habilitado. */
    birthdaysEnabled?: boolean;
    /** Regra/benefício do aniversariante (ex.: "com 10 convidados ganha 1 espumante"). */
    birthdayRules?: string;
    /** Lista VIP criada automaticamente com o evento. Ausente = desligado (eventos antigos). */
    vipListEnabled?: boolean;
    /** Regra da lista VIP (ex.: "free até 00h para nomes na lista"). */
    vipListRules?: string;
    /** ID da lista VIP automática dentro de guestLists. */
    vipListId?: string | null;
    /** Produtor dono do evento (conta). Ausente = evento da casa. */
    producerUid?: string;
    /** Nome do produtor (etiqueta na agenda da casa). */
    producerName?: string;
    /** Venda de ingressos ligada (pelo Mercado Pago da casa) */
    ticketSales?: boolean;
    /** Lotes, na ordem em que abrem */
    ticketLots?: import('@/lib/tickets').TicketLot[];
}

/** Produtor da casa (nightclubProfiles/{clubId}/producers/{uid}): cria e cuida só dos eventos dele. */
export interface ClubProducer {
    id: string;
    uid: string;
    email?: string;
    name?: string;
    createdAt?: Timestamp | string;
}

export interface GuestList {
    id: string;
    title: string;
    description?: string;
    isActive: boolean;
    createdAt: Timestamp | string;
    guestCount?: number;
    /** Limite de nomes na lista. null/ausente = sem limite. */
    maxGuests?: number | null;
    /** Pública: o botão da lista aparece na página do evento. Privada: só quem tem o link. */
    isPublic?: boolean;
    /** Timer: a lista para de aceitar nomes nesse momento. null/ausente = sem timer. */
    closesAt?: Timestamp | string | null;
    /** "birthday": lista criada pelo próprio aniversariante na página do clube. "ticket": ingressos pagos de um lote (criada pelo servidor). */
    type?: 'standard' | 'birthday' | 'ticket';
    /** Dados públicos do aniversariante (só nas listas de aniversário). */
    birthday?: { name: string; photo?: string } | null;
    /** Lista de aniversário criada com login: a conta do aniversariante */
    ownerUid?: string;
    /** Regra da lista (ex.: lista VIP: "free até 00h"). */
    rules?: string;
    /** Criada automaticamente pelo toggle "Lista VIP" do evento. */
    autoVip?: boolean;
    /** Foto da lista (data URL quadrada), escolhida pelo admin. Ausente = foto do clube. */
    photo?: string | null;
}

/**
 * Acesso de hostess à portaria de um clube.
 * ID do documento: `${clubId}_${uid}` (login e senha criados pelo admin).
 * Acessos antigos, por conta Google, usam `${clubId}_${email}` e não têm `uid`/`login`.
 */
export interface StaffAccess {
    id: string;
    clubId: string;
    clubName: string;
    clubSlug?: string;
    /** Login que a hostess digita (sem o e-mail interno). */
    login?: string;
    uid?: string;
    /** Hostess com a própria conta (convite): nome dela */
    name?: string;
    /** Hostess de um produtor: só faz check-in nos eventos dele. Ausente = hostess da casa. */
    producerUid?: string;
    email: string;
    createdAt: Timestamp | string;
}

export interface Guest {
    id: string;
    name: string;
    createdAt: Timestamp | string;
    checkedIn?: boolean;
    checkedInAt?: Timestamp | string | null;
    /** Agrupa os nomes enviados juntos pela mesma pessoa. */
    submissionId?: string;
    /** O próprio aniversariante (lista de aniversário). */
    isBirthdayPerson?: boolean;
    /** Contato do aniversariante (só no nome dele; não fica no documento público da lista). */
    phone?: string;
    birthDate?: string;
    /** Código do promoter que trouxe o convidado (link com ?p=<código>). */
    promoterId?: string;
    /** Conta do cliente (o nome que ele mesmo colocou, logado) e a foto do perfil dele. */
    uid?: string;
    photo?: string;
    /** Nome colocado por um cliente logado (amigo dele): quem adicionou, com o apelido e a foto. */
    addedByUid?: string;
    addedByName?: string;
    addedByPhoto?: string;
    /** Ingresso pago: o pedido e o lote */
    ticketOrderId?: string;
    ticketLot?: string;
}

/**
 * Promoter do clube (nightclubProfiles/{clubId}/promoters/{código}). O ID do documento é o
 * código do link pessoal dele (?p=<código>), em minúsculas.
 */
export interface Promoter {
    id: string;
    name: string;
    phone?: string;
    active: boolean;
    /** Quanto ganha: por pessoa que entrou (check-in) ou por nome colocado na lista. */
    reward?: { type: 'checkin' | 'name'; amount: number };
    createdAt?: Timestamp | string;
    /** Convite de acesso em aberto (uso único; some quando o promoter aceita) */
    inviteCode?: string;
    /** Conta do promoter ligada pelo convite */
    linkedUid?: string;
    linkedEmail?: string;
}

/** Prefixo do conteúdo do QR code de um convidado. */
export const GUEST_QR_PREFIX = 'CLUBVIP';

/** Monta o texto do QR code: CLUBVIP:<eventId>:<listId>:<guestId> */
export function buildGuestQrValue(eventId: string, listId: string, guestId: string) {
    return `${GUEST_QR_PREFIX}:${eventId}:${listId}:${guestId}`;
}

export function parseGuestQrValue(value: string): { eventId: string; listId: string; guestId: string } | null {
    const parts = value.trim().split(':');
    if (parts.length !== 4 || parts[0] !== GUEST_QR_PREFIX || parts.some(p => !p)) return null;
    return { eventId: parts[1], listId: parts[2], guestId: parts[3] };
}

export const PixelCropSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
});
export type PixelCrop = z.infer<typeof PixelCropSchema>;

export const ProcessImageInputSchema = z.object({
  imageDataUri: z.string().describe("The source image as a data URI."),
  crop: PixelCropSchema.describe("The crop parameters for the image."),
  storagePath: z.string().describe("The base path in Firebase Storage to save the image."),
  fileName: z.string().describe("The name of the file to save in Storage."),
  cropEnabled: z.boolean().describe("Whether cropping should be applied."),
});
export type ProcessImageInput = z.infer<typeof ProcessImageInputSchema>;

export const ProcessImageOutputSchema = z.object({
  url: z.string().describe("The public URL of the uploaded image."),
});
export type ProcessImageOutput = z.infer<typeof ProcessImageOutputSchema>;
