export const logger = (service, msg) => {
    console.log(`[${new Date().toISOString()}] [${service}] ${msg}`);
};
