// Quita los emojis del comienzo de un texto SOLO para mostrarlo.
// Varias vistas arman mensajes como "✅ Guardado" o "❌ Error..." y deciden si el
// aviso es de éxito o de error mirando ese emoji: por eso el texto original no se
// toca y la limpieza se hace recién al mostrarlo (AppNotification, ConfirmDialog).
const EMOJI_INICIAL =
  /^(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B06}\u{2B07}\u{2B05}\u{27A1}\u{FE0F}\u{200D}]\s*)+/u;

export const sinEmojiInicial = (texto) =>
  typeof texto === 'string' ? texto.replace(EMOJI_INICIAL, '') : texto;
