import { TablesService } from './tables.service';
export declare class TablesController {
    private readonly tablesService;
    constructor(tablesService: TablesService);
    create(body: any): Promise<import("mongoose").Document<unknown, {}, import("./schemas/table.schema").Table, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/table.schema").Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }>;
    bulkCreate(body: any[]): Promise<(Omit<import("mongoose").Document<unknown, {}, import("./schemas/table.schema").Table, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/table.schema").Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }, string | number | symbol> & Omit<any, "_id">)[]>;
    findAll(branchId?: string): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/table.schema").Table, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/table.schema").Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    })[]>;
    findOne(id: string): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/table.schema").Table, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/table.schema").Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null>;
    update(id: string, body: any): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/table.schema").Table, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/table.schema").Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null>;
    remove(id: string): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/table.schema").Table, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/table.schema").Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null>;
}
