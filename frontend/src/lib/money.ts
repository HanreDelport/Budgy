// Display only: all real money math stays on the backend as Decimal
const formatter = new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" });

export const formatMoney = (value: string) => formatter.format(Number(value));