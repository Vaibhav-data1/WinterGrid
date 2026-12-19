"""Versioned state repositories. Every mutation is one atomic compare-and-swap."""

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from .models import State
from .demo import seed


class Conflict(Exception):
    pass


class NotFound(Exception):
    pass


class SQLiteRepository:
    def __init__(self, path):
        self.path = str(path)
        Path(self.path).parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as con:
            con.execute("PRAGMA journal_mode=WAL")
            con.execute(
                "CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, version INTEGER NOT NULL, data TEXT NOT NULL)"
            )
            con.execute(
                "INSERT OR IGNORE INTO state VALUES (1, 0, ?)",
                (seed().model_dump_json(),),
            )

    @contextmanager
    def connect(self):
        connection = sqlite3.connect(self.path, timeout=15)
        try:
            with connection:
                yield connection
        finally:
            connection.close()

    def read(self):
        with self.connect() as con:
            return State.model_validate_json(
                con.execute("SELECT data FROM state WHERE id=1").fetchone()[0]
            )

    def mutate(self, fn):
        with self.connect() as con:
            con.execute("BEGIN IMMEDIATE")
            state = State.model_validate_json(
                con.execute("SELECT data FROM state WHERE id=1").fetchone()[0]
            )
            result = fn(state)
            state.version += 1
            con.execute(
                "UPDATE state SET version=?, data=? WHERE id=1",
                (state.version, state.model_dump_json()),
            )
            return result


class DynamoRepository:
    def __init__(self, table_name, table=None):
        if table is None:
            import boto3

            table = boto3.resource("dynamodb").Table(table_name)
        self.table = table
        from botocore.exceptions import ClientError

        self.client_error = ClientError

    def read(self):
        item = self.table.get_item(Key={"pk": "STATE"}, ConsistentRead=True).get("Item")
        if item:
            return State.model_validate_json(item["data"])
        state = seed()
        try:
            self.table.put_item(
                Item={"pk": "STATE", "version": 0, "data": state.model_dump_json()},
                ConditionExpression="attribute_not_exists(pk)",
            )
        except self.client_error as e:
            if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
                raise
            return self.read()
        return state

    def mutate(self, fn):
        for _ in range(8):
            state = self.read()
            old = state.version
            result = fn(state)
            state.version += 1
            data = state.model_dump_json()
            if len(data.encode()) > 380000:
                raise Conflict(
                    "Demo state storage limit reached; archive history before continuing"
                )
            try:
                self.table.put_item(
                    Item={"pk": "STATE", "version": state.version, "data": data},
                    ConditionExpression="#v = :old",
                    ExpressionAttributeNames={"#v": "version"},
                    ExpressionAttributeValues={":old": old},
                )
                return result
            except self.client_error as e:
                if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
                    raise
        raise Conflict("Concurrent changes; refresh and retry")


def repository():
    if os.getenv("WINTERGRID_REPOSITORY", "sqlite") == "dynamodb":
        return DynamoRepository(os.environ["WINTERGRID_TABLE"])
    return SQLiteRepository(os.getenv("WINTERGRID_DB", "./data/wintergrid.sqlite3"))
