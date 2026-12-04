# Créditos e licenças

| Componente | Origem | Licença ou permissão | Onde é usado |
| --- | --- | --- | --- |
| Personagem Lina (10 poses) | [Kit oficial do Hacklab Glina 2026](https://www.hacklabglina.com/) | © Glina Tech; uso permitido nos projetos do Hacklab, mantendo proporções e cores | `assets/lina/`, convertidas para WebP e reduzidas; `lina-alerta-rosto.webp` é um recorte do rosto da pose "alerta", usado nos meses com perda |
| Animação de abertura | Criada pela equipe | Ver `LICENSE` | `js/abertura.js`, `css/abertura.css` e `assets/abertura/`: as imagens são partes da pose "olá" do kit da Lina (corpo, mão e sobreposições), usadas para animar o braço |
| openpyxl | [openpyxl.readthedocs.io](https://openpyxl.readthedocs.io/) | MIT | Só em desenvolvimento: `scripts/gerar_gabarito.py` e `scripts/exportar_gabarito.py` escrevem e leem a planilha-gabarito |
| LibreOffice | [libreoffice.org](https://www.libreoffice.org/) | MPL 2.0, usado como programa externo, não incluído | Só em desenvolvimento: recalcular a planilha-gabarito (o Excel também serve) |
| axe-core e Playwright | [axe-core](https://github.com/dequelabs/axe-core), [Playwright](https://playwright.dev/) | MPL 2.0 e Apache 2.0, usados como ferramentas externas, não incluídos | Só em desenvolvimento: auditoria de acessibilidade e capturas de tela |
| Código, dados fictícios e textos | Este repositório | Ver `LICENSE` | Todo o projeto |

O site publicado não usa bibliotecas de terceiros. Nenhum componente copyleft é incorporado ao projeto (item 9.5 do edital).
