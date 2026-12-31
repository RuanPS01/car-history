/** Placa lida letra a letra: sem isso o leitor de tela tenta pronunciar "ABC1D23". */
export function formatPlateLabel(plate: string): string {
  return `Placa ${plate.split('').join(' ')}`;
}
