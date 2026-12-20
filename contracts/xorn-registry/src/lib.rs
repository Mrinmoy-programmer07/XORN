#![no_std]
use soroban_sdk::{contract, contractevent, contractimpl, contracttype, Address, BytesN, Env};

pub const SCHEMA_VERSION: u32 = 1;
pub const RECORD_TTL: u32 = 172_800;
// SHA-256 of the official Stellar Testnet passphrase. Checked by every entry point.
const TESTNET_ID: [u8; 32] = [
    206, 224, 48, 45, 89, 132, 77, 50, 189, 202, 145, 92, 130, 3, 221, 68, 179, 63, 187, 126, 220,
    25, 5, 30, 163, 122, 190, 223, 40, 236, 212, 114,
];

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Schema,
    Review(Address, BytesN<32>),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReviewRecord {
    pub fingerprint: BytesN<32>,
    pub author: Address,
    pub ledger: u32,
    pub timestamp: u64,
    pub schema_version: u32,
}

#[contractevent]
pub struct ReviewRegistered {
    #[topic]
    pub author: Address,
    #[topic]
    pub fingerprint: BytesN<32>,
    pub ledger: u32,
    pub timestamp: u64,
    pub schema_version: u32,
}

fn testnet(env: &Env) {
    assert!(
        env.ledger().network_id() == BytesN::from_array(env, &TESTNET_ID),
        "Testnet only"
    );
}

#[contract]
pub struct SecurityRegistry;

#[contractimpl]
impl SecurityRegistry {
    pub fn __constructor(env: Env) {
        testnet(&env);
        env.storage()
            .instance()
            .set(&DataKey::Schema, &SCHEMA_VERSION);
    }

    pub fn register_review(env: Env, author: Address, fingerprint: BytesN<32>) -> ReviewRecord {
        testnet(&env);
        author.require_auth();
        let key = DataKey::Review(author.clone(), fingerprint.clone());
        if let Some(record) = env.storage().persistent().get(&key) {
            return record;
        }
        let record = ReviewRecord {
            fingerprint: fingerprint.clone(),
            author: author.clone(),
            ledger: env.ledger().sequence(),
            timestamp: env.ledger().timestamp(),
            schema_version: SCHEMA_VERSION,
        };
        env.storage().persistent().set(&key, &record);
        let ttl = RECORD_TTL.min(env.storage().max_ttl());
        env.storage().persistent().extend_ttl(&key, ttl / 2, ttl);
        env.storage().instance().extend_ttl(ttl / 2, ttl);
        ReviewRegistered {
            author,
            fingerprint,
            ledger: record.ledger,
            timestamp: record.timestamp,
            schema_version: SCHEMA_VERSION,
        }
        .publish(&env);
        record
    }

    pub fn get_review(env: Env, author: Address, fingerprint: BytesN<32>) -> Option<ReviewRecord> {
        testnet(&env);
        env.storage()
            .persistent()
            .get(&DataKey::Review(author, fingerprint))
    }

    pub fn verify_review(env: Env, author: Address, fingerprint: BytesN<32>) -> bool {
        testnet(&env);
        env.storage()
            .persistent()
            .has(&DataKey::Review(author, fingerprint))
    }

    pub fn version(env: Env) -> u32 {
        testnet(&env);
        SCHEMA_VERSION
    }
}

#[cfg(test)]
mod test;
