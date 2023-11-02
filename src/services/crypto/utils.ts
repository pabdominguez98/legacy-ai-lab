import { ICompany } from "@dupin/dupin-knex";
import { CryptoService } from "./crypto.service";

export function decryptOpenAiCustomKeyFromCompany(company?: ICompany) {
    if(!company) {
        console.info('Company not found in decryptOpenAiCustomKeyFromCompany. Must required company to decrypt.')
        return null;
    }
    let customApiKey: string | null = null;
    const cryptoService = new CryptoService();

    if (company && company.openAiPrivateKey && company.openAIKey && company.openaiEnable) {
        try {
            customApiKey = cryptoService.decrypt(company.openAIKey);
            console.info("CustomApiKey has been decrypted.")
        } catch (e) {
            console.error("Error decrypting custom company apikey.")
            throw new Error("Error decrypting custom company apikey.")
        }
    }
    return customApiKey
}