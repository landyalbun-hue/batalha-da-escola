# Biblioteca de Assets 3D — Academia Nexus: Ascensão dos Despertos (Nexus World 2.0)

Esta pasta (`public/assets/world/`) foi preparada para armazenar os modelos 3D definitivos (`.glb` / `.gltf`), texturas (`.ktx2` / `.png` / `.webp`), animações e arquivos de licença para funcionamento 100% offline no APK Android e na versão Web.

## Estrutura de Pastas

- `architecture/` — Prédios, portões, pontes, paredes, colunas, telhados, escadas.
- `furniture/` — Cadeiras, camas, mesas, estantes, bancos, geladeiras, armários.
- `nature/` — Árvores, cerejeiras, arbustos, pedras, rochas costeiras, plantas.
- `city/` — Postes, placas, fachadas urbanas, vitrines, máquinas de bebida.
- `vehicles/` — Veículos estacionados, ônibus escolar, barcos no cais.
- `school/` — Carteiras escolares, quadros digitais, armários de alunos, pódios.
- `laboratory/` — Cápsulas de análise, terminais científicos, sensores de poder.
- `sports/` — Equipamentos de musculação, barras, tatames, tabelas, piscinas.
- `food/` — Bandejas, pratos, lanches, bebidas do refeitório e cidade.
- `textures/` — Mapas PBR (albedo, normal, roughness, AO, lightmap) e arquivos KTX2.
- `animations/` — Clipes externos de animação de exploração (`.glb`).
- `licenses/` — Registros de origem, autor e licença (CC0, CC-BY, MIT, etc.) de cada asset importado.

## Estado Atual

Nenhum modelo `.glb` externo de cenário foi fabricado ou importado ainda.
Para testar modelos localmente no Preview, utilize o **Importador Local de Modelos GLB/glTF** dentro do menu de Ajustes Gráficos do Modo História.
Para incorporar modelos definitivamente ao APK offline, adicione o arquivo `.glb` na pasta correspondente e registre sua entrada verificada em `src/engine/world/worldAssetLibrary.ts`, incluindo o arquivo de licença nesta pasta `licenses/`.
