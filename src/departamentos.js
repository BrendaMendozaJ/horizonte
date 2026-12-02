// Los 25 departamentos (24 + la Provincia Constitucional del Callao) con su sigla. La forma de cada uno está en data/fuentes/peru-departamentos.json
// (mismos nombres y siglas).
export const DEPARTAMENTOS = [
  ['Amazonas', 'AMA'], ['Áncash', 'ANC'], ['Apurímac', 'APU'], ['Arequipa', 'ARE'], ['Ayacucho', 'AYA'], ['Cajamarca', 'CAJ'], ['Callao', 'CAL'],
  ['Cusco', 'CUS'], ['Huancavelica', 'HUV'], ['Huánuco', 'HUC'], ['Ica', 'ICA'], ['Junín', 'JUN'], ['La Libertad', 'LAL'], ['Lambayeque', 'LAM'],
  ['Lima', 'LIM'], ['Loreto', 'LOR'], ['Madre de Dios', 'MDD'], ['Moquegua', 'MOQ'], ['Pasco', 'PAS'], ['Piura', 'PIU'], ['Puno', 'PUN'],
  ['San Martín', 'SAM'], ['Tacna', 'TAC'], ['Tumbes', 'TUM'], ['Ucayali', 'UCA'],
].map(([nombre, sigla]) => ({ nombre, sigla }));
export const NOMBRES_DE_DEPARTAMENTOS = DEPARTAMENTOS.map((d) => d.nombre);
