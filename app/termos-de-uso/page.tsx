import Legal, { type Secao } from '@/components/Legal';
import { info } from '@/lib/info';

export const metadata = {
  title: 'Termos de Uso da Lanchonete em Itapevi',
  description: 'Termos de uso do MDogão Itapevi: conta com Google, pedido pelo site, confirmação da loja, valores e pagamento combinado com a loja.',
};

const secoes: Secao[] = [
  {
    id: 'aceitacao', titulo: 'Aceitação dos termos',
    blocos: [
      `Estes termos regem o uso do site do **${info.nome}** (${info.rua}, ${info.bairro}). Ao navegar ou montar um pedido, você concorda com eles e com a [Política de privacidade](/politica-de-privacidade) e a [Política de cookies](/politica-de-cookies). Se não concordar, pedimos que não use o site.`,
    ],
  },
  {
    id: 'site', titulo: 'O que é este site',
    blocos: [
      'O site apresenta o restaurante, o cardápio, o rodízio e os canais de contato, e permite fazer e acompanhar pedidos com a sua conta. Ele não processa pagamentos e não cobra nada de você pelo uso.',
    ],
  },
  {
    id: 'pedidos', titulo: 'Pedidos pelo cardápio',
    blocos: [
      { h3: '3.1. Como funciona' },
      'No cardápio, você escolhe os itens e os personaliza (ponto da carne, molhos a mais e observações), escolhe retirada ou entrega e toca em "Finalizar pedido". Para enviar, é preciso entrar com a sua conta Google; o pedido montado não se perde no login. O pedido vai direto para a loja, e você acompanha cada etapa na página do pedido e em "Meus pedidos".',
      'Para evitar abusos, há limite de pedidos por conta: até 5 por dia, e um intervalo mínimo entre pedidos seguidos.',
      { h3: '3.2. Preços e valores' },
      'Os valores do carrinho são de referência; o total do pedido é recalculado pelo sistema com os preços vigentes. Itens sem preço aparecem como "valor a confirmar", e extras sem preço (como alguns molhos) também são confirmados pela loja. A taxa de entrega, quando houver, é confirmada pela loja junto com o pedido.',
      { h3: '3.3. Confirmação' },
      'O pedido só vale depois que a loja o confirmar; a confirmação aparece na página do pedido. Itens podem estar indisponíveis, e a loja pode entrar em contato para propor substituições ou ajustes, que você aceita ou não.',
      { h3: '3.4. Pagamento' },
      'A forma de pagamento é combinada diretamente com a loja. Este site não processa pagamentos e não pede nem guarda dados de cartão.',
      { h3: '3.5. Retirada, entrega e alterações' },
      'Retirada na loja ou entrega no endereço informado. Para cancelar ou alterar um pedido, fale com a loja o quanto antes pelos [canais de contato](/contato), pois os itens são preparados na hora. Se a loja cancelar um pedido, ele aparece como cancelado na página do pedido.',
      { h3: '3.6. Sua conta' },
      'A conta é pessoal e usa o login do Google: mantenha o acesso à sua conta Google protegido. Você pode corrigir nome, telefone e endereços em "Minha conta" e pedir a exclusão da conta pelo e-mail de contato.',
    ],
  },
  {
    id: 'cardapio', titulo: 'Cardápio, preços e disponibilidade',
    blocos: [
      'Preços, itens, descrições, fotos e horários podem mudar sem aviso e podem estar desatualizados. O cardápio publicado é o de janeiro de 2025. Em caso de diferença, vale o que a loja confirmar no atendimento. As fotos são ilustrativas.',
    ],
  },
  {
    id: 'uso', titulo: 'Uso permitido',
    blocos: [
      'Você se compromete a informar dados verdadeiros (nome, endereço, contato) e a usar o site apenas para fazer pedidos e falar com a loja. Não é permitido:',
      { lista: [
        'tentar acessar áreas ou dados que não são públicos, ou testar vulnerabilidades sem autorização (para relatar uma falha, veja o [security.txt](/.well-known/security.txt));',
        'sobrecarregar o site com acessos automatizados abusivos;',
        'enviar pedidos falsos, ofensivos ou com o objetivo de prejudicar a loja ou terceiros;',
        `copiar o site para se passar pelo ${info.nome}.`,
      ] },
    ],
  },
  {
    id: 'propriedade', titulo: 'Propriedade intelectual',
    blocos: [
      `Marca, logotipo, textos, imagens e vídeos do site pertencem ao ${info.nome} ou são usados com autorização. Não é permitido copiá-los, reproduzi-los ou usá-los comercialmente sem permissão por escrito.`,
    ],
  },
  {
    id: 'terceiros', titulo: 'Links e serviços de terceiros',
    blocos: [
      'O site usa ou aponta para serviços de terceiros (login do Google, Supabase, WhatsApp, Instagram, Google Maps, ViaCEP). Eles têm termos e políticas próprios, e não nos responsabilizamos pelo funcionamento deles.',
    ],
  },
  {
    id: 'responsabilidade', titulo: 'Disponibilidade e limitação de responsabilidade',
    blocos: [
      'Procuramos manter o site correto e no ar, mas não garantimos que ele esteja livre de erros, falhas ou interrupções. Não nos responsabilizamos por danos decorrentes de indisponibilidade do site ou de serviços de terceiros, de informações incorretas fornecidas por você ou de caso fortuito ou força maior. Nada nestes termos limita direitos que a lei garante ao consumidor.',
    ],
  },
  {
    id: 'alteracoes', titulo: 'Alterações dos termos',
    blocos: ['Podemos atualizar estes termos a qualquer momento. A versão vigente é a publicada nesta página, com a data da última revisão no topo.'],
  },
  {
    id: 'lei', titulo: 'Lei aplicável e foro',
    blocos: [
      'Estes termos são regidos pelas leis do Brasil, em especial o Código de Defesa do Consumidor (Lei nº 8.078/1990) e o Marco Civil da Internet (Lei nº 12.965/2014). Fica eleito o foro do domicílio do consumidor para resolver qualquer questão, conforme a lei.',
    ],
  },
  {
    id: 'contato', titulo: 'Contato',
    blocos: [`Dúvidas sobre estes termos: [${info.email}](mailto:${info.email}).`],
  },
];

export default function Termos() {
  return (
    <Legal
      atual="/termos-de-uso"
      titulo="Termos de uso"
      sub="Regras simples para usar o site e fazer pedidos: como o pedido funciona, como a loja confirma, o que são valores de referência e como combinamos o pagamento."
      secoes={secoes}
    />
  );
}
