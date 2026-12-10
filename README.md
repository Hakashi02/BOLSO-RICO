# MoneyTrack

Sistema de controle financeiro pessoal feito com HTML, CSS, JavaScript e Supabase.

## O que tem

- Login e cadastro com e-mail e senha, Google e Apple (Supabase Auth)
- Salário, entradas, saídas, despesas e compras parceladas
- Visão geral, calendário, histórico e previsão financeira
- Dados salvos por usuário no Supabase, com Row Level Security

## Como rodar

Abra `index.html` em um servidor local, por exemplo:

```bash
python3 -m http.server 8000
```

Depois acesse `http://localhost:8000`.

## Banco de dados

Execute `supabase.sql` no SQL Editor do Supabase para criar as tabelas
`moneytrack_dados` e `moneytrack_admins` e as políticas de segurança.
A URL e a chave pública (anon) do projeto ficam em `config.js`.
