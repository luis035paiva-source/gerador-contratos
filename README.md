# Gerador de Contratos — Story Maker

Aplicação web para gerar contratos personalizados de prestação de serviços de **Story Maker** em PDF A4, construída com fluxo guiado **Step-by-Step (6 etapas)** para que qualquer pessoa preencha sem dúvidas no celular ou no computador.

Os dados dos profissionais contratados (Luis e Raiany) já vêm configurados; basta escolher a modalidade do evento, seguir os passos guiados e baixar o PDF paginado ou copiar o resumo pronto para o WhatsApp.

## Modalidades de Contrato Incluídas

Na **Etapa 1**, você escolhe o tipo de cobertura e o contrato se adapta sozinho (título, cláusula de escopo, itens não inclusos e campos de local):

1. **Casamento Completo**: Cobertura de cerimônia e festa/recepção (com campo opcional para local de making of).
2. **Só Making Of**: Cobertura exclusiva dos bastidores e preparação (noiva, noivo, debutante ou aniversariante), delimitando na Cláusula I que cerimônia e recepção não integram o escopo.
3. **Só Cerimônia**: Cobertura exclusiva da cerimônia religiosa ou civil, votos e cumprimentos no local, ressalvando que não inclui making of nem festa posterior.
4. **Festa / Evento Social**: Aniversários, 15 anos, formaturas, bodas e recepções sociais (suporta horários que atravessam a meia-noite, ex.: `20h00` às `01h00`).
5. **Evento Corporativo**: Inaugurações, congressos, workshops, lançamentos e cobertura institucional de marca, com suporte completo a **CNPJ**, razão social e representante legal.
6. **Personalizado**: Liberdade total para editar o título do contrato, a nomenclatura do serviço e todos os locais.

## Fluxo Guiado Step-by-Step (6 Etapas)

1. **Tipo de Contrato**: Seleção visual da modalidade e opção de aplicar carga horária e valores sugeridos com um clique.
2. **Contratante**: Dados do cliente (Pessoa Física com CPF ou Empresa com CNPJ), com máscara automática e validação de dígitos verificadores em tempo real.
3. **Evento e Escopo**: Data, cálculo automático das horas de cobertura (incluindo eventos que viram a noite), locais específicos da modalidade e checklist de entregáveis.
4. **Valores e Pagamento**: Painel de proporção financeira em tempo real (Entrada vs. Saldo), detecção automática de **Sinal/Arras** quando a entrada supera 30% (arts. 417 a 420 do Código Civil) e atalhos rápidos de vencimento (`1 dia antes do evento`, `7 dias antes`, `No dia do evento`).
5. **Regras e Prazos**: Proteções jurídicas (remarcação, cancelamento, profissional substituto, portfólio, LGPD, direito de arrependimento CDC art. 49) e observações extras por cláusula.
6. **Revisão e PDF**: Diagnóstico interativo com botões que levam direto ao campo pendente, atalhos de cidade/data de assinatura, **Download do PDF A4** e botão **Copiar resumo p/ WhatsApp**.

> Prefere ver tudo em uma página só? Basta clicar em **"Ver todas as etapas"** no topo para alternar entre o modo passo a passo e a lista completa.

## Estrutura

```text
index.html                         Assistente passo a passo (6 etapas) e pré-visualização A4
css/styles.css                     Design system Operate + Read (mobile-first e split-view desktop)
js/app.js                          Navegação step-by-step, máscaras, persistência e eventos
js/contrato.js                     Redação dinâmica por modalidade, cláusulas e resumo WhatsApp
js/regras.js                       Modalidades, validação CPF/CNPJ, virada de noite e auditoria
js/pdf.js                          Renderização do PDF A4 paginado com jsPDF
js/extenso.js                      Números, valores monetários e datas por extenso
js/planilha.js                     Integração com a planilha Serviços - Essencel (Google Sheets)
apps-script/IntegracaoPlanilha.gs  Web App Google Apps Script para colar na planilha
PRODUCT.md                         Contexto de produto (Impeccable)
DESIGN.md                          Sistema de design e tokens (Impeccable)
```

## Integração com Planilha (`Serviços - Essencel`)

Na **Etapa 6 (Revisão e PDF)**, o painel **Integração com Planilha Essencel** conecta o gerador ao Google Sheets sem backend nem exposição de credenciais:

1. Na planilha **Serviços - Essencel**, abra **Extensões → Apps Script**, cole `apps-script/IntegracaoPlanilha.gs` e implante como **App da Web** (*Executar como: Eu*, *Quem pode acessar: Qualquer pessoa*).
2. Cole a URL `/exec` na Etapa 6 do gerador e clique em **Testar conexão**.
3. Sempre que clicar em **Baixar Contrato em PDF** (ou **Registrar na Planilha**), o cliente, datas, horário, local, telefone, CPF/CNPJ, forma de pagamento, valor, entrada recebida, checkbox **Já Pagou?** e **Observação/Preferências** são lançados na aba `Serviços` preservando as fórmulas de `A Pagar` e `Status Pagamento`.

## Rodando localmente

```bash
python -m http.server 8000
# Acesse http://localhost:8000
```
