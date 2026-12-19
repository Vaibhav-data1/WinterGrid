"""Exercise Dynamo CAS semantics with the AWS SDK stub, without network or credentials."""

import boto3
import botocore.session
from botocore.configprovider import ConstantProvider
from botocore.stub import Stubber, ANY
import pytest
from wintergrid.repository import DynamoRepository, Conflict
from wintergrid.demo import seed
from wintergrid.service import commit


def table():
    session = botocore.session.Session()
    session.get_component("config_store").set_config_provider(
        "profile", ConstantProvider(None)
    )
    return (
        boto3.Session(botocore_session=session)
        .resource(
            "dynamodb",
            region_name="ap-south-1",
            aws_access_key_id="test",
            aws_secret_access_key="test",
        )
        .Table("wintergrid-test")
    )


def test_dynamo_conditional_commit_and_stale_rejection():
    t = table()
    repo = DynamoRepository("wintergrid-test", t)
    old = seed()
    committed = old.model_copy(deep=True)
    commit(committed, 0, "optimized")
    committed.version = 1
    with Stubber(t.meta.client) as stub:
        stub.add_response(
            "get_item",
            {
                "Item": {
                    "pk": {"S": "STATE"},
                    "version": {"N": "0"},
                    "data": {"S": old.model_dump_json()},
                }
            },
            {
                "TableName": "wintergrid-test",
                "Key": {"pk": "STATE"},
                "ConsistentRead": True,
            },
        )
        stub.add_client_error(
            "put_item",
            service_error_code="ConditionalCheckFailedException",
            http_status_code=400,
            expected_params={
                "TableName": "wintergrid-test",
                "Item": ANY,
                "ConditionExpression": "#v = :old",
                "ExpressionAttributeNames": {"#v": "version"},
                "ExpressionAttributeValues": {":old": 0},
            },
        )
        stub.add_response(
            "get_item",
            {
                "Item": {
                    "pk": {"S": "STATE"},
                    "version": {"N": "1"},
                    "data": {"S": committed.model_dump_json()},
                }
            },
            {
                "TableName": "wintergrid-test",
                "Key": {"pk": "STATE"},
                "ConsistentRead": True,
            },
        )
        with pytest.raises(Conflict, match="stale"):
            repo.mutate(lambda s: commit(s, 0, "optimized"))
        stub.assert_no_pending_responses()


def test_dynamo_successful_write_conserves_stock_and_creates_missions():
    t = table()
    repo = DynamoRepository("wintergrid-test", t)
    initial = seed()
    with Stubber(t.meta.client) as stub:
        stub.add_response(
            "get_item",
            {
                "Item": {
                    "pk": {"S": "STATE"},
                    "version": {"N": "0"},
                    "data": {"S": initial.model_dump_json()},
                }
            },
            {
                "TableName": "wintergrid-test",
                "Key": {"pk": "STATE"},
                "ConsistentRead": True,
            },
        )
        stub.add_response(
            "put_item",
            {},
            {
                "TableName": "wintergrid-test",
                "Item": ANY,
                "ConditionExpression": "#v = :old",
                "ExpressionAttributeNames": {"#v": "version"},
                "ExpressionAttributeValues": {":old": 0},
            },
        )

        def apply(state):
            result = commit(state, 0, "optimized")
            assert sum(sum(w.stock.values()) for w in state.warehouses) == 0
            assert sum(sum(m.items.values()) for m in state.missions) == 1350
            return result

        assert repo.mutate(apply)["allocated"] == 1350
        stub.assert_no_pending_responses()
