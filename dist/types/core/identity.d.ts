type GetUserID = Function & {
    userId?: number;
    cookie?: string;
};
declare const generateUniqueIdentifier: () => string;
declare const getUserId: GetUserID;
declare function getClientCode(): string;
export { getUserId, getClientCode, generateUniqueIdentifier };
