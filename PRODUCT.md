# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML5, CSS3, and ES Modules JavaScript (zero build step, hosted on GitHub Pages, client-side PDF generation via jsPDF).

## Users

Luis Augusto Paiva and Raiany dos Reis Andrade (Story Makers / wedding and event mobile video creators in Minas Gerais, Brazil), operating primarily on mobile phones while talking to clients on WhatsApp, as well as on desktop when reviewing contracts.

## Product Purpose

Generate legally sound, customized Brazilian service contracts (Prestação de Serviços de Story Maker) in A4 PDF format, automatically create signature links via Autentique API v2, and register each booking in Google Sheets (`Serviços - Essencel`) in under two minutes through a mobile-first 4-step wizard.

## Positioning

Unlike generic document templates where users manually edit brackets and risk broken clause numbering, gender/plural agreement errors, or missing legal protections (such as Civil Code arras over 30%, CDC 7-day远程 cooling-off, or minor assistance), this tool dynamically composes and audits the entire legal text in real time based on the selected contract modality (`Casamento Completo`, `Só Making Of`, `Só Cerimônia`, `Festa / Evento Social`, `Evento Corporativo`, `Personalizado`).

## Operating Context

Used right after closing a quote on WhatsApp. The user selects the contract modality, fills in client and event details step by step, checks real-time legal/data validations, downloads the formatted A4 PDF, and copies a ready-to-send WhatsApp summary for the client. Everything persists in `localStorage` with zero backend dependencies.

## Capabilities and Constraints

- Guided 4-step mobile-first wizard (`Tipo de evento`, `Cliente`, `Evento e valores`, `Conferir e enviar`) with desktop full-form toggle and single thumb-zone bottom bar on phones.
- Smart-paste from WhatsApp messages + ViaCEP automatic address lookup + 1-tap entry % chips (`Sem entrada`, `30%`, `50%`, `Pago 100%`).
- Secure Autentique API v2 integration + Google Sheets (`Serviços - Essencel`) sync via Google Apps Script proxy (`PropertiesService`), keeping the API key completely out of the public GitHub Pages repo.
- 1-Tap Magic Pairing Link (`#conectar=...`) so Raiany activates her phone once with zero technical setup.
- Six contract modalities: Casamento Completo, Só Making Of, Só Cerimônia, Festa / Evento Social, Evento Corporativo, and Personalizado.
- Support for both CPF (individuals) and CNPJ (corporate events) with check-digit validation and automatic input formatting.
- Overnight event duration calculation (e.g., parties starting at 20:00 and ending at 02:00).
- Real-time legal audit with clickable deep-links that jump directly to the step and field requiring correction.

## Brand Commitments

- Pre-filled default contractors: Luis Augusto Paiva and Raiany dos Reis Andrade.
- Language: Brazilian Portuguese (`pt-BR`), clear, direct, and legally accurate without intimidating jargon in the form labels.

## Evidence on Hand

- Existing production repository (`luis035paiva-source/gerador-contratos`) with `js/contrato.js`, `js/regras.js`, `js/pdf.js`, `js/extenso.js`, `js/app.js`, `index.html`, and `css/styles.css`.

## Product Principles

1. **Zero Doubt at Every Step:** Progressive disclosure guides the user from modality choice to final PDF with contextual helpers and smart defaults.
2. **Modality-Driven Legal Precision:** Choosing "Só Making Of", "Só Cerimônia", "Festa", or "Evento Corporativo" adapts both the visible inputs and the legal scope clauses automatically.
3. **Mobile-First Speed, Desktop Split-View Clarity:** Large touch targets and a persistent bottom bar on phones; side-by-side live A4 document preview on desktop.
4. **Prevent Errors Before They Reach the PDF:** Auto-masks, date shortcuts, duration calculators, and clickable validation items eliminate manual mistakes.
