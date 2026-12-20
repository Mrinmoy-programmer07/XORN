use super::*;
use soroban_sdk::{
    testutils::{storage::Persistent as _, Address as _, Events as _, Ledger as _},
    IntoVal, Symbol, TryFromVal, Val, Vec,
};

fn setup() -> (Env, Address, Address, BytesN<32>) {
    let env = Env::default();
    env.ledger().set_network_id(TESTNET_ID);
    env.ledger().set_sequence_number(42);
    env.ledger().set_timestamp(1_800_000_000);
    let id = env.register(SecurityRegistry, ());
    let author = Address::generate(&env);
    let hash = BytesN::from_array(&env, &[7; 32]);
    (env, id, author, hash)
}

#[test]
fn authorized_record_has_exact_fields_and_auth() {
    let (env, id, author, hash) = setup();
    env.mock_all_auths();
    let record = SecurityRegistryClient::new(&env, &id).register_review(&author, &hash);
    assert_eq!(record.author, author);
    assert_eq!(record.fingerprint, hash);
    assert_eq!(record.ledger, 42);
    assert_eq!(record.timestamp, 1_800_000_000);
    assert_eq!(record.schema_version, 1);
    assert_eq!(env.auths().len(), 1);
    assert_eq!(env.auths()[0].0, author);
}

#[test]
fn duplicate_preserves_record_and_emits_no_new_event() {
    let (env, id, author, hash) = setup();
    env.mock_all_auths();
    let client = SecurityRegistryClient::new(&env, &id);
    let original = client.register_review(&author, &hash);
    let events = env.events().all().events().len();
    env.ledger().set_sequence_number(50);
    env.ledger().set_timestamp(1_800_000_100);
    assert_eq!(client.register_review(&author, &hash), original);
    assert_eq!(events, 1);
    // SDK 30 exposes the most recent invocation's events, not a cumulative log.
    assert!(env.events().all().events().is_empty());
    assert_eq!(client.get_review(&author, &hash), Some(original));
}

#[test]
fn unauthorized_registration_is_rejected_without_record() {
    let (env, id, author, hash) = setup();
    let client = SecurityRegistryClient::new(&env, &id);
    assert!(client.try_register_review(&author, &hash).is_err());
    assert_eq!(client.get_review(&author, &hash), None);
}

#[test]
fn different_authors_share_fingerprint_without_overwrite() {
    let (env, id, author, hash) = setup();
    env.mock_all_auths();
    let client = SecurityRegistryClient::new(&env, &id);
    let original = client.register_review(&author, &hash);
    let other = Address::generate(&env);
    let second = client.register_review(&other, &hash);
    assert_eq!(second.author, other);
    assert_eq!(client.get_review(&author, &hash), Some(original));
}

#[test]
fn fingerprints_are_isolated() {
    let (env, id, author, hash) = setup();
    env.mock_all_auths();
    let client = SecurityRegistryClient::new(&env, &id);
    client.register_review(&author, &hash);
    let other = BytesN::from_array(&env, &[8; 32]);
    assert!(!client.verify_review(&author, &other));
    client.register_review(&author, &other);
    assert_eq!(
        client.get_review(&author, &other).unwrap().fingerprint,
        other
    );
    assert!(client.verify_review(&author, &hash));
}

#[test]
fn missing_record_and_public_reads_need_no_auth() {
    let (env, id, author, hash) = setup();
    let client = SecurityRegistryClient::new(&env, &id);
    assert_eq!(client.get_review(&author, &hash), None);
    assert!(!client.verify_review(&author, &hash));
    assert_eq!(client.version(), 1);
    assert!(env.auths().is_empty());
}

#[test]
fn registered_record_is_public_without_mock_auth() {
    let (env, id, author, hash) = setup();
    env.mock_all_auths();
    let client = SecurityRegistryClient::new(&env, &id);
    client.register_review(&author, &hash);
    env.mock_auths(&[]);
    assert!(client.verify_review(&author, &hash));
    assert_eq!(client.get_review(&author, &hash).unwrap().author, author);
    assert!(env.auths().is_empty());
}

#[test]
fn emits_structured_success_event() {
    let (env, id, author, hash) = setup();
    env.mock_all_auths();
    SecurityRegistryClient::new(&env, &id).register_review(&author, &hash);
    let events = env.events().all();
    assert_eq!(events.events().len(), 1);
    let expected = ReviewRegistered {
        author,
        fingerprint: hash,
        ledger: 42,
        timestamp: 1_800_000_000,
        schema_version: 1,
    };
    use soroban_sdk::events::Event;
    assert_eq!(events.events(), &[expected.to_xdr(&env, &id)]);
}

#[test]
fn storage_key_and_ttl_are_bounded() {
    let (env, id, author, hash) = setup();
    env.mock_all_auths();
    SecurityRegistryClient::new(&env, &id).register_review(&author, &hash);
    env.as_contract(&id, || {
        let key = DataKey::Review(author, hash);
        let ttl = env.storage().persistent().get_ttl(&key);
        assert!(ttl >= RECORD_TTL.min(env.storage().max_ttl()) - 1);
        assert!(ttl <= env.storage().max_ttl());
        let value: Val = key.into_val(&env);
        let encoded = Vec::<Val>::try_from_val(&env, &value).unwrap();
        let tag = Symbol::try_from_val(&env, &encoded.get(0).unwrap()).unwrap();
        assert_eq!(tag, Symbol::new(&env, "Review"));
    });
}

#[test]
fn non_testnet_entry_points_reject() {
    let (env, id, author, hash) = setup();
    env.ledger().set_network_id([1; 32]);
    env.mock_all_auths();
    let client = SecurityRegistryClient::new(&env, &id);
    assert!(client.try_register_review(&author, &hash).is_err());
    assert!(client.try_get_review(&author, &hash).is_err());
    assert!(client.try_verify_review(&author, &hash).is_err());
    assert!(client.try_version().is_err());
}

#[test]
fn duplicate_still_requires_authorization() {
    let (env, id, author, hash) = setup();
    env.mock_all_auths();
    let client = SecurityRegistryClient::new(&env, &id);
    let original = client.register_review(&author, &hash);
    env.mock_auths(&[]);
    assert!(client.try_register_review(&author, &hash).is_err());
    assert_eq!(client.get_review(&author, &hash), Some(original));
}

#[test]
fn one_authors_permission_cannot_register_another_author() {
    use soroban_sdk::testutils::{MockAuth, MockAuthInvoke};
    let (env, id, author, hash) = setup();
    let other = Address::generate(&env);
    env.mock_auths(&[MockAuth {
        address: &author,
        invoke: &MockAuthInvoke {
            contract: &id,
            fn_name: "register_review",
            args: (author.clone(), hash.clone()).into_val(&env),
            sub_invokes: &[],
        },
    }]);
    let client = SecurityRegistryClient::new(&env, &id);
    assert!(client.try_register_review(&other, &hash).is_err());
    assert_eq!(client.get_review(&other, &hash), None);
}

#[test]
fn reads_do_not_mutate_record_lifetime() {
    let (env, id, author, hash) = setup();
    env.mock_all_auths();
    let client = SecurityRegistryClient::new(&env, &id);
    client.register_review(&author, &hash);
    let ttl = env.as_contract(&id, || {
        env.storage()
            .persistent()
            .get_ttl(&DataKey::Review(author.clone(), hash.clone()))
    });
    env.ledger().set_sequence_number(44);
    assert!(client.verify_review(&author, &hash));
    client.get_review(&author, &hash);
    assert_eq!(
        env.as_contract(&id, || env
            .storage()
            .persistent()
            .get_ttl(&DataKey::Review(author, hash))),
        ttl - 2
    );
}

#[test]
fn constructor_schema_key_matches_read_only_abi() {
    let (env, id, _, _) = setup();
    env.as_contract(&id, || {
        let version: u32 = env.storage().instance().get(&DataKey::Schema).unwrap();
        assert_eq!(version, 1);
        let value: Val = DataKey::Schema.into_val(&env);
        let encoded = Vec::<Val>::try_from_val(&env, &value).unwrap();
        assert_eq!(encoded.len(), 1);
        assert_eq!(
            Symbol::try_from_val(&env, &encoded.get(0).unwrap()).unwrap(),
            Symbol::new(&env, "Schema")
        );
    });
}
