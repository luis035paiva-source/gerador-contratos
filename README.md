# Contratos Essencel — Gerador de Contratos e Assinatura

Aplicação web mobile-first para gerar contratos personalizados de **Story Maker** em PDF A4, **enviar automaticamente ao Autentique com links curtos de assinatura** e **registrar na planilha `Serviços - Essencel`** — tudo em **4 passos simples** pensados para uso rápido no celular.

## Como funciona (4 passos)

1. **Tipo de evento:** Escolha entre *Casamento Completo*, *Só Making Of*, *Só Cerimônia*, *Festa / Evento Social*, *Evento Corporativo* ou *Personalizado*. O contrato adapta automaticamente título, cláusula de escopo, exclusões e campos de local.
2. **Cliente:** Cole direto a mensagem do WhatsApp para preenchimento automático (nome, CPF/CNPJ, telefone, e-mail, CEP e endereço) ou digite com máscara e validação em tempo real. Inclui busca automática de endereço por CEP (ViaCEP) e controle rápido `Ela` / `Ele`.
3. **Evento e valores:** Defina data (o vencimento do saldo e credenciais são preenchidos sozinhos para 1 dia antes), início/término com cálculo automático de horas (incluindo eventos que viram a noite), local sem precisar digitar preposição, chips de entrada rápida (`Sem entrada`, `30%`, `50%`, `Pago 100%`) e forma de pagamento. As cláusulas de proteção padrão da Essencel ficam prontas dentro de **Ajustes avançados**.
4. **Conferir e enviar:** Veja a ficha resumo, corrija eventuais pendências com 1 toque, escolha quem assina (cliente + Raiany e/ou Luis) e clique em **Gerar Contrato + Link Autentique**. Na hora aparecem:
   - Link curto de assinatura da **cliente** + botão verde **Enviar no WhatsApp** (mensagem pronta).
   - Link curto **Assinar agora** para a equipe (Raiany / Luis) assinar direto no celular.
   - Confirmação de registro automático na aba `Serviços` da planilha **Serviços - Essencel** (sem duplicar).

## Integração Autentique API v2 + Google Sheets (Configuração única)

A chave de API do Autentique **nunca fica no repositório público do GitHub**. Ela fica protegida no **Google Apps Script** vinculado à planilha `Serviços - Essencel`:

1. Abra a planilha **Serviços - Essencel** → **Extensões → Apps Script**.
2. Cole todo o código de [`apps-script/IntegracaoPlanilha.gs`](apps-script/IntegracaoPlanilha.gs) (há um botão **Copiar código Apps Script v2** dentro do Passo 4 do site) e salve.
3. No menu lateral esquerdo do Apps Script, clique na engrenagem (**Configurações do projeto**) → **Propriedades de script** → adicione:
   - `AUTENTIQUE_API_KEY`: sua chave de API gerada no painel do Autentique.
   - `PIN_EQUIPE` *(opcional)*: uma senha curta para restringir acessos.
4. Clique em **Implantar → Nova implantação** (ou **Gerenciar implantações → Editar → Nova versão**):
   - Tipo: **App da Web**
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
5. Copie a URL gerada (terminada em `/exec`), abra o Gerador de Contratos no Passo 4 → **Configurar Autentique e Planilha (1 vez)**, cole a URL e clique em **Testar conexão**.
6. Clique em **Copiar link p/ celular da Raiany** e envie para ela no WhatsApp. Ao abrir uma única vez, o celular dela já recebe a URL, o PIN (se houver) e os dados fixos da equipe automaticamente via hash (`#conectar=...`).

> **Por que usar `#conectar=...`?** O trecho após `#` nunca é enviado ao servidor e não expõe a chave do Autentique (que permanece guardada apenas nas Propriedades de script do Google Apps Script).

## Estrutura

```text
index.html                         Assistente mobile-first (4 passos) e prévia A4
css/styles.css                     Design system Operate + Read (thumb zone no celular)
js/app.js                          Fluxo 4 passos, cola WhatsApp, ViaCEP, Autentique e UX
js/contrato.js                     Redação dinâmica, preposição automática e msgs WhatsApp
js/regras.js                       Modalidades, validação CPF/CNPJ e auditoria por passo
js/pdf.js                          PDF A4 (jsPDF) com correção de kerning e export base64
js/planilha.js                     Cliente Autentique v2 + Planilha + link #conectar=
js/extenso.js                      Números, moeda e datas por extenso
apps-script/IntegracaoPlanilha.gs  Proxy Apps Script v2 (Autentique + Google Sheets)
PRODUCT.md                         Contexto de produto (Impeccable)
DESIGN.md                          Sistema de design e tokens (Impeccable)
```

## Rodando localmente

```bash
python -m http.server 8000
# Acesse http://localhost:8000
```
