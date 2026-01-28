/**
 * Gera um código de visitante curto e único
 * Formato: XXX-001 (3 letras da empresa + número sequencial)
 * Ex: VIZ-001, VIZ-002, etc.
 */
export const generateVisitorCode = (companyName: string, existingCount: number): string => {
  // Pegar as 3 primeiras letras do nome da empresa (em maiúsculas)
  const prefix = companyName
    .replace(/[^a-zA-Z]/g, '') // Remove caracteres não-alfabéticos
    .substring(0, 3)
    .toUpperCase()
    .padEnd(3, 'X'); // Se tiver menos de 3 letras, completa com X
  
  // Número sequencial com 3 dígitos (001, 002, etc.)
  const sequentialNumber = String(existingCount + 1).padStart(3, '0');
  
  return `${prefix}-${sequentialNumber}`;
};

/**
 * Gera código alternativo caso haja colisão
 */
export const generateFallbackCode = (companyName: string): string => {
  const prefix = companyName
    .replace(/[^a-zA-Z]/g, '')
    .substring(0, 3)
    .toUpperCase()
    .padEnd(3, 'X');
  
  const randomSuffix = Math.random().toString(36).substring(2, 5).toUpperCase();
  const timestamp = Date.now().toString().slice(-4);
  
  return `${prefix}-${timestamp}${randomSuffix}`;
};
