import type { MeiProfile } from "../contracts/index.js";
import type { Repositories } from "../repositories/index.js";
import { notFound } from "./errors.js";

export class ProfileService {
  constructor(private readonly repos: Repositories) {}
  async get(): Promise<MeiProfile> {
    const p = await this.repos.profile.get();
    if (!p) throw notFound("Perfil do MEI não cadastrado. Rode o seed ou PUT /api/profile.");
    return p;
  }
  async update(p: MeiProfile): Promise<MeiProfile> {
    await this.repos.profile.upsert(p);
    return p;
  }
}
