import { Document, Types } from 'mongoose';
export declare class Table extends Document {
    branchId: Types.ObjectId;
    tableNumber: number;
    capacity: number;
    isActive: boolean;
}
export declare const TableSchema: import("mongoose").Schema<Table, import("mongoose").Model<Table, any, any, any, any, any, Table>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Table, Document<unknown, {}, Table, {
    id: string;
}, import("mongoose").DefaultSchemaOptions> & Omit<Table & Required<{
    _id: Types.ObjectId;
}> & {
    __v: number;
}, "id"> & {
    id: string;
}, {
    _id?: import("mongoose").SchemaDefinitionProperty<Types.ObjectId, Table, Document<unknown, {}, Table, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Table & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }, "id"> & {
        id: string;
    }> | undefined;
    isActive?: import("mongoose").SchemaDefinitionProperty<boolean, Table, Document<unknown, {}, Table, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Table & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }, "id"> & {
        id: string;
    }> | undefined;
    branchId?: import("mongoose").SchemaDefinitionProperty<Types.ObjectId, Table, Document<unknown, {}, Table, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Table & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }, "id"> & {
        id: string;
    }> | undefined;
    tableNumber?: import("mongoose").SchemaDefinitionProperty<number, Table, Document<unknown, {}, Table, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Table & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }, "id"> & {
        id: string;
    }> | undefined;
    capacity?: import("mongoose").SchemaDefinitionProperty<number, Table, Document<unknown, {}, Table, {
        id: string;
    }, import("mongoose").DefaultSchemaOptions> & Omit<Table & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }, "id"> & {
        id: string;
    }> | undefined;
}, Table>;
