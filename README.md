# Gerador de Contratos — Story Maker

App web para gerar contratos de prestação de serviços de Story Maker em PDF a
partir de um formulário. Os dados dos contratados (Luis e Raiany) já vêm
preenchidos; basta informar os dados do cliente, do evento e dos valores.

## Como usar

1. Abra o app: **https://luis035paiva-source.github.io/gerador-contratos/**
2. Preencha os dados do contratante (é possível adicionar mais de uma pessoa).
3. Ajuste evento, valores, prazos e, se quiser, cláusulas extras.
4. Clique em **Gerar PDF**. O arquivo é baixado com o nome do cliente e a data
   do evento.

O texto do contrato aparece em tempo real na pré-visualização ao lado do
formulário. O que você digita fica salvo no navegador (localStorage), então dá
para fechar e voltar depois.

## Recursos

- Contratantes e contratados dinâmicos (adicionar/remover pessoas).
- Concordância automática de gênero e plural no texto (CONTRATANTE /
  CONTRATANTES, CONTRATADO / CONTRATADA...).
- Valores e datas escritos por extenso automaticamente
  (`R$ 660,00 (seiscentos e sessenta reais)`, `10 de outubro de 2026`).
- Saldo calculado a partir do valor total menos a entrada.
- PDF em A4 com texto justificado, cabeçalho, numeração de páginas e linhas de
  assinatura.

## Estrutura

```
index.html        formulário e pré-visualização
css/styles.css    estilos
js/app.js         formulário, persistência e eventos
js/contrato.js    texto do contrato (cláusulas e concordância)
js/pdf.js         renderização do PDF (jsPDF)
js/extenso.js     números, valores e datas por extenso
```

Tudo roda no navegador — nenhum dado é enviado para servidor algum.

## Rodando localmente

Como o app usa módulos ES, abra por um servidor local:

```bash
python -m http.server 8000
# depois acesse http://localhost:8000
```
