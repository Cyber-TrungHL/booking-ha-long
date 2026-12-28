export const distance = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${String(km).replace('.', ',')} km`);
