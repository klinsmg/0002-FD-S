# Inventário — MDogão Itapevi

Estado da branch `melhorias-seguranca-desempenho` (Fase 6). Perfis: **Público** (visitante), **Cliente** (logado com
Google), **Loja/Admin** (mesmo perfil: papel `admin`, e-mail+senha+2FA; a loja é única), **Entregador** (Google + liberado pelo
admin) e **Sistema** (banco/servidor). Rastreamento (GPS, mapas, rotas, Google Maps) **removido na migração 022**: o pedido
anda pelos status Novo → Em preparo → Pronto → Saiu para entrega (a loja direciona a um entregador) → Entregue (o
entregador dá baixa no app dele) / Cancelado.

## 1. Funções por perfil

### Público / visitante
| Função | Onde | O que faz |
|---|---|---|
| Ver cardápio, buscar e filtrar | `/cardapio` (Alpine, `lib/carrinho.ts`) | Cardápio com busca instantânea (debounce), filtro por categoria e carrinho no navegador |
| Montar carrinho | `/cardapio` | Itens, variantes, ponto da carne, molhos, observações; salvo no `localStorage` |
| Consultar CEP | `/cardapio` (ViaCEP) | Preenche o endereço de entrega a partir do CEP |
| Contato pelo WhatsApp | `/contato` | Abre o WhatsApp com a mensagem pronta (sem servidor) |
| Ver horários, endereço e mapa | `/`, `/contato`, rodapé | Horários lidos do banco (`lib/horarios.ts`), mapa da Embed API |
| Entrar com Google | `entrarComGoogle` | Login OAuth no servidor (PKCE, cookies httpOnly), "manter conectado" opcional |
| Ler políticas | `/politica-de-privacidade`, `/termos-de-uso`, `/politica-de-cookies` | Textos legais |

### Cliente (logado)
| Função | Onde | O que faz |
|---|---|---|
| Fazer pedido | `createOrder` | Valida o carrinho, limite de tentativas, grava pelo `create_order` (preços do banco); máx. 5/dia |
| Acompanhar pedido ao vivo | `/pedido/[id]` + `AoVivo` | Status em tempo real (WebSocket privado) e linha do tempo |
| Ver meus pedidos | `/conta`, `/conta/pedidos` | Lista paginada (15/página) com status |
| Editar perfil | `salvarPerfil` | Nome e telefone |
| Gerenciar endereços (até 5) | `createAddress`, `updateAddress`, `deleteAddress`, `setDefaultAddress` | CRUD com endereço padrão |
| Avaliar a loja | `abrirConvite`, `recusarConvite`, `enviarAvaliacao`, `registrarGoogle` | Convite após 3 pedidos entregues; nota + comentário; convite para publicar no Google |
| Sair | `sair` | Encerra a sessão |
| Token do tempo real | `tokenTempoReal` | Entrega o access token (1 h) só para abrir o canal privado do Realtime |

### Loja / Admin (e-mail + senha + 2FA)
| Função | Onde | O que faz |
|---|---|---|
| Entrar / 2FA | `entrar`, `verificarCodigo` | Senha (limite de tentativas) e código TOTP (limite de tentativas) |
| Ativar 2FA | `gerarTotp`, `confirmarTotp` | Cadastra o autenticador (QR) |
| Recuperar senha | `enviarLinkSenha`, `abrirLinkSenha`, `salvarSenha` | Link por e-mail (com limite), sessão de recuperação, nova senha (≥ 12) |
| Quadro da loja ao vivo | `{painel}/loja`, `moverPedido`, `AlertaPedidos` | Colunas Novo → Em preparo → Pronto → Saiu → Encerrados; alerta sonoro de pedido novo |
| Saiu para entrega | `despacharPedido` (`dispatch_order`) | Escolhe o entregador no cartão do pedido Pronto |
| Entregadores | `salvarEntregador` (`admin_set_courier`) | Libera/desativa pelo e-mail da conta Google, em Configurações |
| Detalhe do pedido | `{painel}/pedidos/[id]`, `atualizarPedido` | Status (só próximos válidos), forma de pagamento, observações |
| Taxa de entrega e desconto | `definirValores` | Recalcula o total no banco (só pedido aberto) |
| Imprimir pedido | `{painel}/imprimir/[id]` | Via térmica com impressão automática |
| Lista de pedidos | `{painel}/pedidos` | Paginada |
| Painel (KPIs) | `{painel}` | Faturamento, pedidos, ticket, gráfico de 7 dias, top 3, situação |
| Produtos | `salvarProduto`, `alternarProduto`, `excluirProduto` | CRUD com busca instantânea e formulário recolhido |
| Categorias | `salvarCategoria`, `alternarCategoria`, `excluirCategoria` | CRUD (só exclui vazia), busca instantânea |
| Relatórios e CSV | `{painel}/relatorios`, `{painel}/relatorios/export` | Diário, mensal, mais vendidos, avaliações; CSV protegido contra injeção de fórmula |
| Horário de funcionamento | `salvarHorarios` | Edita os 7 dias; o site é regerado na hora |
| Auditoria | `/br4t5v0/auditoria` | Linha do tempo dos pedidos e tentativas barradas |
| Sair | `POST /3ntr4r/sair` | Encerra a sessão (só POST) |

### Entregador (Google + liberado pelo admin)
| Função | Onde | O que faz |
|---|---|---|
| Ver entregas e resumo | `/entregador` | Entregas com ele agora, entregas de hoje/7 dias e soma das taxas (atualiza a cada 20 s) |
| Dar baixa | `/entregador/[id]` (`BaixaEntrega`), `confirmarEntrega` | Confirma "Entregue"; o banco confere que a entrega é dele e está em andamento |
| Recusar / não entregue | `devolverEntrega(motivo)` | Recusar, cliente ausente, endereço não encontrado ou outro → o pedido volta para "Pronto" |
| Rota e ligação | links do Google Maps (pelo endereço) e `tel:` | Abre o app de mapas do celular; o site não coleta localização |

### Sistema / backend (banco Postgres/Supabase)
| Função | Tipo | O que faz |
|---|---|---|
| `create_order` | RPC (cliente) | Cria pedido + itens + extras numa transação, preços do catálogo |
| `create_contact` | RPC (cliente) | Mensagem de contato (com limite) |
| `admin_set_order_amounts` | RPC (admin) | Taxa e desconto, recalcula total |
| `review_invite`, `review_decline`, `review_submit`, `review_google_click` | RPC (cliente) | Convite e avaliação |
| `anonymize_customer_data` | RPC (sistema) | LGPD: anonimiza dados ao excluir a conta |
| `dispatch_order`, `courier_confirm_delivery`, `courier_return_delivery`, `admin_set_courier`, `admin_list_couriers`, `is_courier` | RPC | Despacho (admin), baixa e devolução (entregador), gestão de entregadores |
| `is_admin` (exige 2FA/aal2), `order_status_ok`, `clean_text` | Auxiliares | Usadas nas políticas e regras |
| `orders_prepare`, `order_items_prepare`, `order_items_recalc`, `order_item_extras_prepare`, `order_item_extras_recalc` | Gatilhos | Limpeza de texto, preços e totais |
| `orders_status_flow` | Gatilho | Fluxo de status válido pela API |
| `orders_daily_limit` | Gatilho | 5 pedidos/dia por cliente (com trava de concorrência) |
| `orders_log_event`, `orders_cancel_delivery` | Gatilhos | Linha do tempo dos status; cancelar encerra a entrega |
| `orders_broadcast` | Gatilho | Publicam no Realtime (`loja`, `pedido:<id>`) |
| `handle_new_user`, `profiles_clean`, `addresses_limit`, `addresses_single_default`, `set_updated_at` | Gatilhos | Perfil automático, limpeza, até 5 endereços, um padrão, datas |

## 2. Páginas e rotas
| URL | Perfil com acesso | Finalidade |
|---|---|---|
| `/` | Público | Página principal (hero, rodízio, visita, horários) |
| `/cardapio` | Público (pedido exige login) | Cardápio e carrinho |
| `/contato` | Público | Contato pelo WhatsApp, endereço, horários, mapa |
| `/login` | Público | Entrar com Google |
| `/politica-de-privacidade`, `/termos-de-uso`, `/politica-de-cookies` | Público | Textos legais |
| `/llms.txt`, `/llms-full.txt`, `/ai.txt`, `/alt.txt`, `/robots.txt`, `/sitemap.xml` | Público | Arquivos para buscadores/IA |
| `/pedido/[id]` | Cliente dono | Acompanhamento ao vivo do pedido |
| `/conta` | Cliente | Resumo e pedidos recentes |
| `/conta/pedidos` | Cliente | Todos os pedidos (paginado) |
| `/conta/configuracoes` | Cliente | Perfil e endereços |
| `/conta/enderecos` | Cliente | Endereços (atalho) |
| `/conta/seguranca` | Cliente | Sessão e conta |
| `/3ntr4r`, `/3ntr4r/2fa` | Loja/Dev (antes do 2FA); cliente logado = 404 | Senha e código (todo login) |
| `/3ntr4r/recuperar` | Loja/Dev (aal1) | Código de recuperação (uso único): remove o 2FA perdido e leva ao cadastro |
| `/3ntr4r/seguranca` | Loja/Dev (aal1) | Cadastro obrigatório do 2FA + 10 códigos de recuperação |
| `/3ntr4r/senha` | Público com link de recuperação | Trocar a senha do admin |
| `{painel}/loja` | Loja/Dev (aal2) | Quadro da loja ao vivo |
| `{painel}/pedidos`, `{painel}/pedidos/[id]` | Loja/Dev (aal2) | Lista e detalhe |
| `{painel}` | Loja/Dev (aal2) | Painel de KPIs |
| `{painel}/produtos`, `{painel}/categorias` | Loja/Dev (aal2) | Catálogo |
| `{painel}/relatorios` | Loja/Dev (aal2) | Relatórios |
| `/br4t5v0/auditoria` | Dev (aal2 + confirmação 2FA de risco) | Acessos ao painel/2FA, linha do tempo, tentativas barradas |
| `/br4t5v0`, `/br4t5v0/seguranca`, `/br4t5v0/confirmar` | Dev (aal2) | Área Dev; códigos de recuperação e redefinir 2FA (risco); confirmação 2FA |
| `/conta/configuracoes#modo` | Loja/Dev | Modo Avançado / Modo Cliente |
| `{painel}/configuracoes` | Loja/Dev (aal2) | Conta, 2FA, horários, entregadores |
| `/entregador`, `/entregador/[id]` | Entregador (login se não logado) | Entregas e baixa |
| `/cozinha` | Cozinha: conta Google liberada em Configurações › Cozinha (login se não logado) | Pedidos confirmados pelo caixa, completos e em letra grande; Começar preparo e Pronto (migração 026) |
| `{painel}/imprimir/[id]` | Loja/Dev (aal2) | Impressão térmica |
| `/admin` e qualquer outra | Público | 404 |

`{painel}` = `/c113nt3` (Admin Loja) ou `/br4t5v0` (Admin Dev: as telas da loja pedem confirmação 2FA). Caminhos em `lib/rotas.ts`.
Quem não tem a role da rota (deslogado, cliente, outra role, Modo Cliente) recebe o 404 genérico, registrado em `admin_audit`.

## 3. Endpoints de API
| Método | Rota | Autenticação | Finalidade |
|---|---|---|---|
| GET | `/api/sessao` | Nenhuma (responde "não logado") | Cabeçalho pergunta se há sessão (só o primeiro nome) |
| GET | `/api/enderecos` | Sessão do cliente (vazio sem sessão) | Nome e endereços salvos para o carrinho |
| GET | `{painel}/relatorios/export?tipo=diario\|mensal\|produtos` | Loja/Dev com aal2 + senha | CSV dos relatórios |
| POST | `/3ntr4r/sair` | Sessão | Sair do painel |
| GET | `/auth/callback?code=` | Código OAuth/PKCE | Troca o código pela sessão; destino de lista fixa |
| GET | `/llms.txt`, `/llms-full.txt`, `/ai.txt`, `/alt.txt` | Nenhuma | Texto estático |
| POST | Server Actions (seção 1) | Conforme o perfil (verificado na ação e no banco) | Formulários e ações do site (mesma origem) |
| WSS | `wss://<projeto>.supabase.co/realtime/v1` canais `pedido:<id>` e `loja` | JWT do usuário; RLS em `realtime.messages` | Tempo real (só leitura; ninguém publica pelo navegador) |
| HTTPS | `https://<projeto>.supabase.co/rest/v1/*` | Chave publicável + JWT; RLS em todas as tabelas | API do banco usada pelo servidor (e acessível com o token do próprio usuário) |
