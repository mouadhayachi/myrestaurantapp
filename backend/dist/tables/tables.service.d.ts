import { Model } from 'mongoose';
import { Table } from './schemas/table.schema';
export declare class TablesService {
    private tableModel;
    constructor(tableModel: Model<Table>);
    create(createTableDto: any): Promise<import("mongoose").Document<unknown, {}, Table, {}, import("mongoose").DefaultSchemaOptions> & Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }>;
    bulkCreate(createTableDtos: any[]): Promise<(Omit<import("mongoose").Document<unknown, {}, Table, {}, import("mongoose").DefaultSchemaOptions> & Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }, string | number | symbol> & Omit<any, "_id">)[]>;
    findAll(): Promise<(import("mongoose").Document<unknown, {}, Table, {}, import("mongoose").DefaultSchemaOptions> & Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    })[]>;
    findByBranch(branchId: string): Promise<(import("mongoose").Document<unknown, {}, Table, {}, import("mongoose").DefaultSchemaOptions> & Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    })[]>;
    findOne(id: string): Promise<(import("mongoose").Document<unknown, {}, Table, {}, import("mongoose").DefaultSchemaOptions> & Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null>;
    update(id: string, updateTableDto: any): Promise<(import("mongoose").Document<unknown, {}, Table, {}, import("mongoose").DefaultSchemaOptions> & Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null>;
    remove(id: string): Promise<(import("mongoose").Document<unknown, {}, Table, {}, import("mongoose").DefaultSchemaOptions> & Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null>;
}
