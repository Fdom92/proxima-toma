const LADO = 192;

/** Recorta la foto a un cuadrado pequeño. Falla si el archivo no es una imagen. */
export async function reducirFoto(archivo: File): Promise<string> {
  const imagen = await createImageBitmap(archivo);
  const lado = Math.min(imagen.width, imagen.height);
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = LADO;
  const dibujo = lienzo.getContext('2d')!;
  // Un PNG transparente saldría negro en JPEG
  dibujo.fillStyle = '#fff';
  dibujo.fillRect(0, 0, LADO, LADO);
  dibujo.drawImage(imagen, (imagen.width - lado) / 2, (imagen.height - lado) / 2, lado, lado, 0, 0, LADO, LADO);
  imagen.close();
  return lienzo.toDataURL('image/jpeg', 0.82);
}
