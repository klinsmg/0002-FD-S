import Legal, { type Secao } from '@/components/Legal';
import { info } from '@/lib/info';

export const metadata = {
  title: 'Privacidade da Lanchonete em Itapevi',
  description: 'Política de privacidade do MDogão Itapevi: dados da sua conta e dos pedidos feitos pelo site, para quê usamos e seus direitos (LGPD).',
};

const email = `[${info.email}](mailto:${info.email})`;

const secoes: Secao[] = [
  {
    id: 'introducao', titulo: 'Introdução',
    blocos: [
      `Esta política explica como o **${info.nome}** ("nós"), estabelecido em ${info.rua}, ${info.bairro}, trata os dados pessoais de quem visita este site e faz pedidos pelo cardápio. Ela segue a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).`,
      'Para fazer um pedido, você entra no site com a sua conta Google. O pedido que você monta no cardápio é enviado à loja quando você toca em "Finalizar pedido" e fica registrado no nosso sistema, onde você acompanha o andamento. O site não processa pagamentos: a forma de pagamento é combinada com a loja.',
      'Ao usar o site, você declara que leu esta política. Se não concordar com algum ponto, não envie dados pelo site.',
    ],
  },
  {
    id: 'principios', titulo: 'Princípios gerais e confidencialidade',
    blocos: [
      'Tratamos seus dados com finalidade específica, só o necessário para atender você, de forma transparente e com medidas de segurança. Não vendemos dados pessoais.',
      'Só têm acesso aos dados as pessoas da loja que atendem pedidos e contatos, e os prestadores de serviço descritos em [Compartilhamento e serviços de terceiros](#terceiros).',
    ],
  },
  {
    id: 'coletamos', titulo: 'Informações que coletamos',
    blocos: [
      { h3: '3.1. Informações que você nos fornece' },
      { lista: [
        '**Conta:** ao entrar com o Google, recebemos o seu nome, o seu e-mail e um identificador da conta. Você pode informar também um telefone e corrigir o nome em "Minha conta".',
        '**Endereços:** os endereços de entrega que você salvar na conta (CEP, rua, número, complemento, bairro, cidade e UF).',
        '**Pedido:** itens, quantidades, ponto da carne, molhos e adicionais, observações, nome, telefone (se cadastrado), forma de recebimento (retirada ou entrega), endereço de entrega, valores, forma de pagamento registrada pela loja e o histórico de cada etapa (recebido, confirmado, em preparo, pronto, saiu para entrega, entregue ou cancelado).',
        '**Avaliação:** se você avaliar um pedido, a nota, o comentário e se você clicou para publicar a avaliação no Google.',
        '**Contato:** nome e mensagem digitados no formulário de contato, que abrem uma conversa no WhatsApp. Nessa conversa, a loja também recebe o seu número de telefone e o que você escrever.',
      ] },
      { h3: '3.2. Informações coletadas automaticamente' },
      'Como em qualquer site, o provedor de hospedagem pode registrar dados técnicos de acesso (endereço IP, navegador, data e hora, página acessada) para segurança e funcionamento do serviço.',
      'Usamos também o **Vercel Web Analytics** e o **Vercel Speed Insights** para saber, de forma agregada, quantas pessoas visitam o site e quais páginas são mais vistas: página acessada, origem do acesso (site de onde você veio), país, tipo de dispositivo, sistema e navegador; o Speed Insights mede a velocidade de carregamento das páginas no seu aparelho. Essas ferramentas **não usam cookies** e não grava informações no seu aparelho nem cria um perfil para identificar você entre visitas. Não usamos publicidade nem rastreamento de comportamento.',
      { h3: '3.3. Armazenamento no seu navegador' },
      'O site usa cookies estritamente necessários para manter você conectado à conta e para segurança, e guarda no seu navegador (localStorage) o aviso de cookies já fechado e o pedido que você está montando, para que ele não se perca se você recarregar a página. Veja a [Política de cookies](/politica-de-cookies).',
    ],
  },
  {
    id: 'uso', titulo: 'Como usamos seus dados',
    blocos: [
      { tabela: {
        cab: ['Finalidade', 'Dados', 'Base legal (LGPD, art. 7º)'],
        linhas: [
          ['Criar e manter a sua conta e os endereços salvos', 'Nome, e-mail, identificador da conta, telefone, endereços', 'Execução de contrato ou de procedimentos preliminares a pedido do titular (V)'],
          ['Receber, confirmar, preparar e entregar o seu pedido e mostrar o andamento e o histórico', 'Pedido, nome, endereço, telefone', 'Execução de contrato ou de procedimentos preliminares a pedido do titular (V)'],
          ['Registrar a sua avaliação do pedido', 'Nota e comentário', 'Consentimento (I): avaliar é opcional'],
          ['Responder dúvidas, reservas e elogios', 'Nome, mensagem, telefone', 'Execução de procedimentos preliminares (V) e legítimo interesse (IX)'],
          ['Preencher o endereço automaticamente pelo CEP', 'CEP', 'Legítimo interesse (IX), a seu pedido'],
          ['Cumprir obrigações fiscais e legais', 'Dados do pedido', 'Cumprimento de obrigação legal (II)'],
          ['Segurança e funcionamento do site', 'Dados técnicos de acesso', 'Legítimo interesse (IX)'],
          ['Entender o uso e a velocidade do site e melhorá-lo (estatísticas agregadas)', 'Página acessada, origem, país, dispositivo, navegador e tempos de carregamento, sem cookies', 'Legítimo interesse (IX)'],
        ],
      } },
      'Não enviamos publicidade, newsletters nem mensagens promocionais. Só entramos em contato para tratar do seu pedido ou da sua mensagem.',
    ],
  },
  {
    id: 'terceiros', titulo: 'Compartilhamento e serviços de terceiros',
    blocos: [
      'Usamos os serviços abaixo. Cada um trata dados conforme a sua própria política.',
      { tabela: {
        cab: ['Serviço', 'Para quê', 'Que dados recebe'],
        linhas: [
          ['Google (login)', 'Entrar no site com a sua conta Google', 'O pedido de login; o Google nos devolve nome, e-mail e identificador da conta'],
          ['Supabase', 'Banco de dados e autenticação do site', 'Dados da conta, endereços, pedidos, avaliações e registros de segurança'],
          ['WhatsApp (Meta)', 'Contato, dúvidas e reservas', 'Nome, mensagem e número de telefone, quando você envia a mensagem'],
          ['ViaCEP', 'Preencher rua, bairro e cidade a partir do CEP', 'Somente o CEP digitado (o restante do endereço não é enviado)'],
          ['Google Maps', 'Mostrar o mapa de como chegar', 'Dados técnicos de acesso e, conforme a política do Google, cookies próprios, quando o mapa é carregado'],
          ['Hospedagem do site (Vercel)', 'Publicar o site e protegê-lo contra ataques', 'Dados técnicos de acesso (IP, navegador, data e hora)'],
          ['Vercel Web Analytics e Speed Insights', 'Estatísticas agregadas de visitas e de velocidade, sem cookies', 'Página acessada, origem, país, dispositivo, navegador e tempos de carregamento'],
          ['Instagram (Meta)', 'Link para o perfil da loja', 'Nenhum, até você clicar no link'],
        ],
      } },
      'Também podemos compartilhar dados se uma lei ou ordem de autoridade competente exigir.',
    ],
  },
  {
    id: 'transferencias', titulo: 'Onde os dados são tratados',
    blocos: [
      'Alguns desses serviços (Supabase, WhatsApp, Google, hospedagem) podem tratar dados em servidores fora do Brasil. Nesses casos, a transferência ocorre com base na LGPD (art. 33), por meio das garantias oferecidas por esses prestadores.',
    ],
  },
  {
    id: 'retencao', titulo: 'Retenção e exclusão',
    blocos: [
      { lista: [
        '**No seu navegador:** o pedido em andamento fica até você tocar em "Limpar pedido" ou limpar os dados do site no navegador.',
        '**Conta e endereços:** enquanto a conta existir. Você pode apagar endereços a qualquer momento em "Minha conta" e pedir a exclusão da conta pelo e-mail indicado em [Seus direitos](#direitos).',
        '**Pedidos:** pelo tempo necessário para atender o pedido, resolver reclamações e cumprir obrigações legais e fiscais.',
        '**Conversas de contato no WhatsApp:** pelo tempo necessário para responder e resolver o assunto.',
        '**No provedor de hospedagem:** registros técnicos são mantidos pelo prazo definido por ele.',
        '**Registros de segurança:** quando você faz um pedido ou alguém tenta entrar no painel da loja, guardamos o endereço IP, o código aleatório do cookie de segurança (disp), a conta (se logado) e a hora, para limitar tentativas repetidas e bloquear abusos (legítimo interesse e segurança, LGPD art. 7º, IX, e art. 46). Esses registros são apagados automaticamente após 7 dias.',
      ] },
      'Você pode pedir a exclusão dos seus dados a qualquer momento (veja [Seus direitos](#direitos)), ressalvadas as informações que a lei nos obriga a guardar.',
    ],
  },
  {
    id: 'seguranca', titulo: 'Segurança',
    blocos: [
      'O site usa conexão criptografada (HTTPS), cabeçalhos de segurança, não carrega scripts de publicidade e trata o que você digita sempre como texto. Os dados da conta e dos pedidos ficam em banco de dados com acesso restrito (cada cliente vê só os próprios dados). Há limite de pedidos por dia e de tentativas seguidas, com bloqueio temporário de abusos. Mesmo assim, nenhum sistema é totalmente imune a falhas. Se você suspeitar de qualquer problema, avise pelo e-mail de [Controlador e contato](#controlador).',
    ],
  },
  {
    id: 'entregadores', titulo: 'Entregadores e equipe da cozinha',
    blocos: [
      'Quem faz entregas para a loja entra no app do entregador (/entregador) com a conta Google. Guardamos o nome, o e-mail, as entregas que a loja mandou para a pessoa e a data e hora da baixa de cada uma, para organizar as entregas e resolver dúvidas sobre pedidos. **Não coletamos a localização** do entregador. Para fazer a entrega, o entregador vê o nome, o telefone e o endereço do cliente daquele pedido.',
      'A equipe da cozinha entra na tela da cozinha (/cozinha) com a conta Google, liberada pela loja. Guardamos o e-mail liberado. A cozinha vê só o necessário para preparar o pedido (itens, opções, observações e o nome do cliente), sem telefone, endereço ou valores.',
      'Entregadores e equipe da cozinha podem pedir acesso, correção ou eliminação dos seus dados pelo e-mail da seção de contato.',
    ],
  },
  {
    id: 'criancas', titulo: 'Crianças e adolescentes',
    blocos: [
      'O site não é direcionado a menores de 18 anos. Pedidos devem ser feitos por maiores de idade ou com a participação de um responsável. Se identificarmos dados de uma criança enviados sem a autorização de um responsável, vamos apagá-los.',
    ],
  },
  {
    id: 'direitos', titulo: 'Seus direitos',
    blocos: [
      'Pela LGPD (art. 18), você pode pedir, a qualquer momento:',
      { lista: [
        'confirmação de que tratamos seus dados e acesso a eles;',
        'correção de dados incompletos, inexatos ou desatualizados;',
        'anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade com a lei;',
        'portabilidade dos dados, conforme regulamentação da ANPD;',
        'eliminação dos dados tratados com o seu consentimento;',
        'informação sobre com quem compartilhamos os dados;',
        'informação sobre a possibilidade de não consentir e suas consequências;',
        'revogação do consentimento e oposição a tratamentos feitos sem consentimento, em caso de descumprimento da lei.',
      ] },
      `Para exercer seus direitos, escreva para ${email}. Respondemos em até 15 dias. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).`,
      { h3: 'Decisões automatizadas' },
      'Não tomamos decisões automatizadas nem fazemos perfis a partir dos seus dados.',
    ],
  },
  {
    id: 'cookies', titulo: 'Cookies e armazenamento local',
    blocos: ['O site usa só cookies estritamente necessários (login e segurança) e nenhum cookie de publicidade ou rastreamento; as estatísticas de visita são feitas sem cookies. Detalhes, com a lista do que é guardado no navegador, na [Política de cookies](/politica-de-cookies).'],
  },
  {
    id: 'controlador', titulo: 'Controlador e contato',
    blocos: [
      `**Controlador:** ${info.nome}, ${info.rua}, ${info.bairro}.`,
      `**Contato para privacidade:** ${email}. Ainda não há um encarregado (DPO) formalmente designado; este e-mail é o canal para qualquer assunto sobre dados pessoais.`,
    ],
  },
  {
    id: 'alteracoes', titulo: 'Alterações desta política',
    blocos: [
      'Podemos atualizar esta política quando o site ou a lei mudarem. A data da última revisão fica no topo da página, e a versão publicada aqui é sempre a vigente. Veja também os [Termos de uso](/termos-de-uso).',
    ],
  },
];

export default function Privacidade() {
  return (
    <Legal
      atual="/politica-de-privacidade"
      titulo="Política de privacidade"
      sub="Leia com atenção: aqui você vê quais dados tratamos quando você cria a conta, faz um pedido ou fala com a gente, para quê, e quais são os seus direitos."
      secoes={secoes}
    />
  );
}
