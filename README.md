# Residência RA — site interativo

Site estático que apresenta a aplicação de realidade aumentada da residência para quem é da equipe técnica e para quem é de fora.

- **Tour guiado**: 10 capítulos curtos, com animações, do menu inicial até a arquitetura do app.
- **Simulador**: os dois controles do Quest são clicáveis e as janelas reagem como no óculos (menu inicial, detecção, instrumentos, voz, identificação por IA, seleção de montagem, painel de progresso, guia visual e guia 3D). O painel lateral explica cada ação e, no modo dev, mostra o caminho no código.
- **Mini Prensa 3D**: modelo 3D com as peças da Mini Prensa, montagem passo a passo, vista explodida e informações de cada peça.

Não há etapa de build. É HTML, CSS e JavaScript puros, com o three.js incluído na pasta `vendor/`.

## Rodar no computador

O site precisa de um servidor local, porque o navegador bloqueia módulos JavaScript e o modelo 3D abertos direto do disco.

```bash
# com Python
python -m http.server 8080

# ou com Node
npx serve .
```

Depois abra `http://localhost:8080`.

## Publicar na Vercel

1. Suba esta pasta para um repositório no GitHub (pode ser privado).
2. Na Vercel, clique em **Add New → Project** e importe o repositório.
3. Em **Framework Preset**, escolha **Other**. Deixe **Build Command** e **Output Directory** vazios.
4. Clique em **Deploy**.

Para restringir o acesso, ative a proteção por senha ou por login da Vercel em **Settings → Deployment Protection**.

## Estrutura

```text
index.html            página única com as quatro seções
css/style.css         estilos (cores e fontes do app)
js/main.js            navegação entre as seções e página da Mini Prensa
js/simulator.js       regras e telas do simulador
js/tour.js            capítulos do tour
js/press.js           visualizador 3D compartilhado
js/data.js            textos dos passos, montagens, modelos e instrumentos
assets/models/        modelo 3D da Mini Prensa (GLB)
assets/guia/          imagens do guia visual de cada passo
assets/img/           fotos usadas no simulador e na página 3D
assets/icons/         ícones das janelas
vendor/three/         three.js e os módulos usados
```

## O que o simulador reproduz

As regras seguem a cena principal do app (`BaseAR`): o menu inicial abre junto com o app, a detecção começa em AprilTag, AprilTag e YOLO não ligam juntos, a seleção de montagem abre sozinha ao entrar na Montagem, a IA da montagem começa desligada, os botões B e X ficam travados durante a análise, trocar o modelo de IA não reinicia a montagem e trocar de montagem pede confirmação.

As respostas da IA são simuladas. No painel lateral dá para escolher se a próxima análise vai aprovar, reprovar, ficar em dúvida ou falhar.

## Créditos e licenças

Veja [CREDITOS.md](./CREDITOS.md).
