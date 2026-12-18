import type { NexusZoneId } from '../../data/nexusWorldCatalog';
import type { BuiltCampusZone } from './campusTexturesAndProps';
import {
  buildBibliotecaZone,
  buildDormitorioAlfaZone,
  buildDormitorioOmegaZone,
  buildEdificioAcademicoZone,
  buildEntradaPrincipalZone,
  buildPatioCentralZone,
  buildRefeitorioZone,
} from './zonesAcademyCore';
import {
  buildAcademiaMusculacaoZone,
  buildCentroTreinamentoZone,
  buildColiseuNexusZone,
  buildEnfermariaZone,
  buildJardimDespertosZone,
  buildLaboratorioPoderesZone,
  buildTerracoPanoramicoZone,
} from './zonesTrainingCombat';
import {
  buildCidadeNexusZone,
  buildComplexoAquaticoZone,
  buildComplexoEsportivoZone,
  buildDiretoriaZone,
  buildFlorestaTreinamentoZone,
  buildSubsoloSecretoZone,
} from './zonesWorldDistricts';

export function buildNexusZone(zoneId: NexusZoneId): BuiltCampusZone {
  switch (zoneId) {
    case 'entrada_principal':
      return buildEntradaPrincipalZone();
    case 'patio_central':
      return buildPatioCentralZone();
    case 'edificio_academico':
      return buildEdificioAcademicoZone();
    case 'dormitorio_alfa':
      return buildDormitorioAlfaZone();
    case 'dormitorio_omega':
      return buildDormitorioOmegaZone();
    case 'refeitorio':
      return buildRefeitorioZone();
    case 'biblioteca':
      return buildBibliotecaZone();
    case 'centro_treinamento':
      return buildCentroTreinamentoZone();
    case 'academia_musculacao':
      return buildAcademiaMusculacaoZone();
    case 'coliseu_nexus':
      return buildColiseuNexusZone();
    case 'terraco_panoramico':
      return buildTerracoPanoramicoZone();
    case 'jardim_despertos':
      return buildJardimDespertosZone();
    case 'enfermaria':
      return buildEnfermariaZone();
    case 'laboratorio_poderes':
      return buildLaboratorioPoderesZone();
    case 'diretoria':
      return buildDiretoriaZone();
    case 'complexo_aquatico':
      return buildComplexoAquaticoZone();
    case 'complexo_esportivo':
      return buildComplexoEsportivoZone();
    case 'floresta_treinamento':
      return buildFlorestaTreinamentoZone();
    case 'subsolo_secreto':
      return buildSubsoloSecretoZone();
    case 'cidade_nexus':
      return buildCidadeNexusZone();
  }
}
