---
name: Gerador de Contratos — Story Maker
description: Sistema de design Operate + Read para geração guiada passo a passo de contratos jurídicos de Story Maker em PDF A4.
colors:
  primary: "#0f4c81"
  primary-hover: "#0a3860"
  primary-tint: "#eef5fc"
  primary-border: "#9ec4eb"
  surface-canvas: "#eef1f5"
  surface-card: "#ffffff"
  surface-subtle: "#f6f8fb"
  surface-paper: "#fcfbf9"
  border-subtle: "#d5dde7"
  border-strong: "#b6c3d4"
  ink-primary: "#121820"
  ink-secondary: "#3f4d5e"
  ink-muted: "#566577"
  danger-ink: "#a61b1b"
  danger-bg: "#fef3f2"
  warn-ink: "#854206"
  warn-bg: "#fffaeb"
  ok-ink: "#135d33"
  ok-bg: "#edfcf2"
typography:
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.4
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
spacing:
  sm: "8px"
  md: "14px"
  lg: "20px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface-card}"
    rounded: "{rounded.sm}"
    padding: "9px 15px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  card-step:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "20px"
---

# Design System: Gerador de Contratos — Story Maker

## Overview

**Creative North Star: "The Editorial Notary Desk"**

A interface combina dois modos complementares do Impeccable: **Operate** no painel esquerdo (um assistente passo a passo em 6 etapas sem fricção nem ambiguidade) e **Read** no painel direito (a folha de papel editorial A4 que reflete cada cláusula em tempo real). O foco absoluto está na clareza operacional no celular e no desktop: quem preenche nunca fica em dúvida sobre qual campo importa, o que entra no contrato ou como corrigir uma inconsistência jurídica.

**Key Characteristics:**
- Fluxo guiado Step-by-Step de **4 etapas** com barra de progresso segmentada sem rolagem lateral no celular e stepper horizontal no desktop.
- Cola rápida do WhatsApp, busca automática de CEP, chips de entrada rápida e cartão pós-geração do Autentique com botão direto **Enviar no WhatsApp**.
- Cartões de modalidade com ícones vetoriais autorais de traço único (`1.75px`) e feedback imediato de escopo jurídico.
- Números tabulares (`tabular-nums`) em toda a superfície para valores monetários, CPFs, CNPJs, datas e durações.
- Separação estrutural por bordas de `1px` e camadas tonais sem sombras decorativas ("No Ghost Card Rule").

## Colors

Paleta contida de alta legibilidade inspirada em papelaria jurídica contemporânea e tinta azul-marinho documental.

### Primary
- **Editorial Legal Blue** (#0f4c81): Ações primárias, etapa ativa no Stepper, modalidade selecionada e foco de teclado.
- **Deep Legal Ink** (#0a3860): Estado hover/active de botões primários e títulos destacados em caixas de orientação.
- **Document Tint** (#eef5fc): Fundo de seleção ativa em cartões de modalidade, checkboxes marcados e pílulas de cálculo.

### Neutral
- **Workspace Slate** (#eef1f5): Plano de fundo geral da aplicação, criando contraste claro com os cartões brancos e a folha de papel.
- **Operating White** (#ffffff): Superfície principal dos cartões de etapa e campos de entrada.
- **Subtle Panel** (#f6f8fb): Segunda camada neutra para cabeçalhos de rodapé de etapa, sub-painéis e cartões de pessoa.
- **Warm Legal Paper** (#fcfbf9): Superfície exclusiva da folha de pré-visualização do contrato.
- **Primary Ink** (#121820), **Secondary Slate** (#3f4d5e) e **Muted Slate** (#566577): Hierarquia tipográfica com contraste ≥ 4.6:1 em todos os rótulos e placeholders.

### Named Rules
**The One Structural Accent Rule.** O azul primário (`#0f4c81`) é reservado exclusivamente para indicar seleção ativa, progresso atual e a ação principal de avanço/geração do PDF.

## Typography

**Body & UI Font:** `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
**Document Read Font:** `Georgia, "Times New Roman", Times, serif`

**Character:** Tipografia de interface direta em escala fixa (`rem`) para operação rápida no celular, pareada com serifada clássica de medida controlada (`75ch`) na pré-visualização jurídica.

### Hierarchy
- **Headline** (700, 1.1875rem, line-height 1.3): Cabeçalho principal de cada uma das 6 etapas.
- **Title** (700, 0.9375rem, line-height 1.4): Subtítulos de seção, nomes de modalidades e cabeçalhos de cláusula.
- **Body** (400, 0.9375rem, line-height 1.5): Descrições de orientação e controles de formulário.
- **Label** (600, 0.8125rem, line-height 1.4): Rótulos persistentes de campos, contadores de etapa e badges de status.

### Named Rules
**The Tabular Legal Numerals Rule.** Todo valor em reais, porcentagem de sinal/arras, CPF, CNPJ, telefone, horário e data utiliza `font-variant-numeric: tabular-nums`.

## Layout

Layout mobile-first com barra de navegação inferior fixa no celular (alternando entre **Passos** e **Contrato**) e visão dividida (`grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr)`) a partir de `1040px`, mantendo a folha de contrato fixa (`sticky`) ao lado da etapa ativa.

## Elevation & Depth

Superfícies planas estruturadas por camadas tonais (`--surface-canvas`, `--surface-subtle`, `--surface-card`) e bordas precisas de `1px solid #d5dde7`, sem combinação de borda com sombra difusa.

### Named Rules
**The Single-Elevation Rule.** Nenhum cartão combina borda de `1px` com `box-shadow` decorativo.

## Shapes

Raios de `16px` nos contêineres de etapa, `12px` nos cartões de modalidade e pessoas, `8px` nos inputs e botões, e `999px` exclusivamente em pílulas informativas de status.

## Components

### Buttons
- **Shape:** Cantos suavemente arredondados (`8px`), altura mínima de toque de `44px` no mobile e `38px` no desktop.
- **Primary:** Fundo `#0f4c81`, texto `#ffffff`, peso `600`.
- **Hover / Focus:** Transição de `150ms` para `#0a3860` e anel `:focus-visible` de `2px` com `outline-offset: 2px`.

### Cards / Containers
- **Corner Style:** `16px` para etapas (`.etapa-card`), `12px` para modalidades (`.card-modalidade`).
- **Background:** `#ffffff` em repouso; `#eef5fc` com borda `#0f4c81` quando selecionado.

### Inputs / Fields
- **Style:** Borda `1px solid #d5dde7`, fundo `#ffffff`, raio `8px`, `font-size: 1rem` no mobile para impedir zoom indesejado no iOS.
- **Focus:** Borda `#0f4c81` e anel `:focus-visible` nítido.

### Navigation (Stepper)
- **Style:** No celular, barra segmentada compacta de 4 passos + barra fixa inferior de polegar (`Voltar` / `Continuar`). No desktop (`≥ 1040px`), grade horizontal de 4 passos numerados com indicador dinâmico (`1..4`, `✓`, `!`).

## Do's and Don'ts

### Do:
- **Do** exibir apenas os campos de local pertinentes à modalidade selecionada na Etapa 1.
- **Do** oferecer atalhos de um clique para datas relativas ao evento (`1 dia antes`, `7 dias antes`, `Hoje`) e navegação direta dos avisos para o campo exato.
- **Do** usar ícones vetoriais SVG com `stroke-width="1.75"` consistente em toda a interface.

### Don't:
- **Don't** usar emojis ou glifos Unicode como ícones de interface.
- **Don't** adicionar kickers/eyebrows acima dos títulos de etapa.
- **Don't** aplicar `border-left` colorido grosso em alertas ou cartões.
